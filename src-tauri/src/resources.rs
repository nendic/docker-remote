use crate::docker::run_checked_public;
use crate::error::{AppError, AppResult};
use crate::models::{ComposeProject, HostSecret, ImageInfo, LogSnapshot, NetworkInfo, VolumeInfo};
use crate::ssh::{compose_argv, compose_command, docker_command, run_remote};
use crate::validate::{validate_compose_path, validate_resource_ref};
use serde_json::Value;
use std::collections::HashMap;

/// Возвращает список образов.
pub async fn list_images(secret: &HostSecret) -> AppResult<Vec<ImageInfo>> {
    let output = run_checked_public(
        secret,
        &docker_command(secret, &["images", "--format", "{{json .}}"]),
    )
    .await?;
    parse_json_lines(&output.stdout, map_image)
}

/// Скачивает образ.
pub async fn pull_image(secret: &HostSecret, image: &str) -> AppResult<String> {
    validate_resource_ref(image)?;
    let output = run_remote(secret, &docker_command(secret, &["pull", image])).await?;
    if output.exit_code != 0 {
        return Err(AppError::msg(crate::ssh::explain_remote_failure(&output)));
    }
    Ok(output.stdout)
}

/// Удаляет образ.
pub async fn remove_image(secret: &HostSecret, image: &str) -> AppResult<String> {
    validate_resource_ref(image)?;
    let output = run_checked_public(secret, &docker_command(secret, &["rmi", image])).await?;
    Ok(output.stdout.trim().to_string())
}

/// Возвращает список томов.
pub async fn list_volumes(secret: &HostSecret) -> AppResult<Vec<VolumeInfo>> {
    let output = run_checked_public(
        secret,
        &docker_command(secret, &["volume", "ls", "--format", "{{json .}}"]),
    )
    .await?;
    let mut volumes = parse_json_lines(&output.stdout, map_volume)?;
    if let Ok(sizes) = crate::disk::read_volume_sizes(secret).await {
        for volume in &mut volumes {
            if let Some(size) = sizes.get(&volume.name) {
                volume.size = size.clone();
            }
        }
    }
    Ok(volumes)
}

/// Удаляет том.
pub async fn remove_volume(secret: &HostSecret, name: &str) -> AppResult<String> {
    validate_resource_ref(name)?;
    let output =
        run_checked_public(secret, &docker_command(secret, &["volume", "rm", name])).await?;
    Ok(output.stdout.trim().to_string())
}

/// Возвращает список сетей.
pub async fn list_networks(secret: &HostSecret) -> AppResult<Vec<NetworkInfo>> {
    let output = run_checked_public(
        secret,
        &docker_command(secret, &["network", "ls", "--format", "{{json .}}"]),
    )
    .await?;
    parse_json_lines(&output.stdout, map_network)
}

/// Возвращает Compose-проекты, включая остановленные.
pub async fn list_compose(secret: &HostSecret) -> AppResult<Vec<ComposeProject>> {
    let output = match run_checked_public(
        secret,
        &compose_command(secret, &["ls", "-a", "--format", "json"]),
    )
    .await
    {
        Ok(output) => output,
        Err(_) => {
            run_checked_public(
                secret,
                &compose_command(secret, &["ls", "--format", "json"]),
            )
            .await?
        }
    };
    let mut projects = parse_compose_list(&output.stdout)?;
    let locations = load_compose_locations(secret).await.unwrap_or_default();
    for project in &mut projects {
        if let Some(location) = locations.get(&project.name) {
            project.config_files = display_config_files(location);
        }
    }
    Ok(projects)
}

/// Выполняет действие над Compose-проектом.
pub async fn compose_action(secret: &HostSecret, project: &str, action: &str) -> AppResult<String> {
    validate_resource_ref(project)?;
    let location = resolve_compose_location(secret, project).await?;
    let mut args = compose_base_args(project, &location)?;
    match action {
        "up" => {
            args.push("up".into());
            args.push("-d".into());
        }
        "stop" => args.push("stop".into()),
        "down" => args.push("down".into()),
        "restart" => args.push("restart".into()),
        _ => return Err(AppError::msg("Неизвестное действие Compose")),
    };
    let output = run_checked_public(secret, &compose_argv(secret, &args)).await?;
    Ok(format!("{}{}", output.stdout, output.stderr))
}

/// Читает логи Compose-проекта.
pub async fn compose_logs(secret: &HostSecret, project: &str) -> AppResult<LogSnapshot> {
    validate_resource_ref(project)?;
    let location = resolve_compose_location(secret, project).await.ok();
    let mut args = match location {
        Some(location) => compose_base_args(project, &location)?,
        None => vec!["-p".into(), project.to_string()],
    };
    args.extend([
        "logs".into(),
        "--timestamps".into(),
        "--tail".into(),
        "400".into(),
    ]);
    let output = run_checked_public(secret, &compose_argv(secret, &args)).await?;
    Ok(crate::docker::split_container_logs(
        &output.stdout,
        &output.stderr,
    ))
}

#[derive(Debug, Clone, Default)]
struct ComposeLocation {
    working_dir: String,
    config_files: Vec<String>,
}

async fn resolve_compose_location(secret: &HostSecret, project: &str) -> AppResult<ComposeLocation> {
    let locations = load_compose_locations(secret).await?;
    if let Some(location) = locations.get(project).cloned() {
        if !location.config_files.is_empty() || !location.working_dir.is_empty() {
            return Ok(location);
        }
    }
    let listed = list_compose_raw(secret).await?;
    let project_info = listed
        .into_iter()
        .find(|item| item.name == project)
        .ok_or_else(|| AppError::msg("Compose-проект не найден"))?;
    location_from_config_files(&project_info.config_files)
}

async fn list_compose_raw(secret: &HostSecret) -> AppResult<Vec<ComposeProject>> {
    let output = match run_checked_public(
        secret,
        &compose_command(secret, &["ls", "-a", "--format", "json"]),
    )
    .await
    {
        Ok(output) => output,
        Err(_) => {
            run_checked_public(
                secret,
                &compose_command(secret, &["ls", "--format", "json"]),
            )
            .await?
        }
    };
    parse_compose_list(&output.stdout)
}

async fn load_compose_locations(
    secret: &HostSecret,
) -> AppResult<HashMap<String, ComposeLocation>> {
    let output = run_checked_public(
        secret,
        &docker_command(
            secret,
            &[
                "ps",
                "-a",
                "--format",
                "{{.Label \"com.docker.compose.project\"}}\t{{.Label \"com.docker.compose.project.working_dir\"}}\t{{.Label \"com.docker.compose.project.config_files\"}}",
            ],
        ),
    )
    .await?;
    let mut locations = HashMap::new();
    for line in output.stdout.lines() {
        let mut parts = line.splitn(3, '\t');
        let name = parts.next().unwrap_or("").trim();
        let working_dir = parts.next().unwrap_or("").trim();
        let config_files = parts.next().unwrap_or("").trim();
        if name.is_empty() {
            continue;
        }
        locations.entry(name.to_string()).or_insert(ComposeLocation {
            working_dir: working_dir.to_string(),
            config_files: split_config_files(config_files),
        });
    }
    Ok(locations)
}

fn compose_base_args(project: &str, location: &ComposeLocation) -> AppResult<Vec<String>> {
    let mut args = Vec::new();
    if !location.working_dir.is_empty() {
        validate_compose_path(&location.working_dir)?;
        args.push("--project-directory".into());
        args.push(location.working_dir.clone());
    }
    args.push("-p".into());
    args.push(project.to_string());
    if location.config_files.is_empty() && location.working_dir.is_empty() {
        return Err(AppError::msg(
            "Не найдены файлы Compose-проекта. Проверьте, что контейнеры проекта ещё существуют.",
        ));
    }
    for file in &location.config_files {
        validate_compose_path(file)?;
        args.push("-f".into());
        args.push(file.clone());
    }
    Ok(args)
}

fn location_from_config_files(config_files: &str) -> AppResult<ComposeLocation> {
    let files = split_config_files(config_files);
    if files.is_empty() {
        return Err(AppError::msg("Не найдены файлы Compose-проекта"));
    }
    let working_dir = files
        .iter()
        .find(|file| file.starts_with('/'))
        .and_then(|file| file.rsplit_once('/').map(|(dir, _)| dir.to_string()))
        .unwrap_or_default();
    if working_dir.is_empty() && files.iter().any(|file| !file.starts_with('/')) {
        return Err(AppError::msg(
            "Не удалось определить каталог Compose-проекта",
        ));
    }
    Ok(ComposeLocation {
        working_dir,
        config_files: files,
    })
}

fn display_config_files(location: &ComposeLocation) -> String {
    if location.config_files.is_empty() {
        return location.working_dir.clone();
    }
    location
        .config_files
        .iter()
        .map(|file| {
            if file.starts_with('/') || location.working_dir.is_empty() {
                file.clone()
            } else {
                format!("{}/{}", location.working_dir.trim_end_matches('/'), file)
            }
        })
        .collect::<Vec<_>>()
        .join(", ")
}

fn split_config_files(raw: &str) -> Vec<String> {
    raw.split(',')
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(ToOwned::to_owned)
        .collect()
}

fn parse_json_lines<T, F>(raw: &str, map: F) -> AppResult<Vec<T>>
where
    F: Fn(&Value) -> T,
{
    let mut items = Vec::new();
    for line in raw.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let value: Value = serde_json::from_str(line)?;
        items.push(map(&value));
    }
    Ok(items)
}

fn parse_compose_list(raw: &str) -> AppResult<Vec<ComposeProject>> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Ok(Vec::new());
    }
    if trimmed.starts_with('[') {
        let values: Vec<Value> = serde_json::from_str(trimmed)?;
        return Ok(values.iter().map(map_compose).collect());
    }
    parse_json_lines(trimmed, map_compose)
}

fn map_image(value: &Value) -> ImageInfo {
    ImageInfo {
        id: json_str(value, "ID"),
        repository: json_str(value, "Repository"),
        tag: json_str(value, "Tag"),
        size: json_str(value, "Size"),
        created: first_non_empty(value, &["CreatedAt", "CreatedSince"]),
    }
}

fn map_volume(value: &Value) -> VolumeInfo {
    VolumeInfo {
        name: json_str(value, "Name"),
        driver: json_str(value, "Driver"),
        mountpoint: json_str(value, "Mountpoint"),
        size: String::new(),
    }
}

fn map_network(value: &Value) -> NetworkInfo {
    NetworkInfo {
        id: first_non_empty(value, &["ID", "Id"]),
        name: json_str(value, "Name"),
        driver: json_str(value, "Driver"),
        scope: json_str(value, "Scope"),
    }
}

fn map_compose(value: &Value) -> ComposeProject {
    ComposeProject {
        name: json_str(value, "Name"),
        status: json_str(value, "Status"),
        config_files: first_non_empty(value, &["ConfigFiles", "ConfigFiles"]),
    }
}

fn first_non_empty(value: &Value, keys: &[&str]) -> String {
    for key in keys {
        let text = json_str(value, key);
        if !text.is_empty() {
            return text;
        }
    }
    String::new()
}

fn json_str(value: &Value, key: &str) -> String {
    value
        .get(key)
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_absolute_compose_paths() {
        let location = ComposeLocation {
            working_dir: "/home/malinovskim/dockers/dragonfly".into(),
            config_files: vec!["docker-compose.yml".into()],
        };
        assert_eq!(
            display_config_files(&location),
            "/home/malinovskim/dockers/dragonfly/docker-compose.yml"
        );
        let args = compose_base_args("dragonfly", &location).expect("args");
        assert!(args.contains(&"--project-directory".into()));
        assert!(args.contains(&"/home/malinovskim/dockers/dragonfly".into()));
        assert!(args.contains(&"-f".into()));
        assert!(args.contains(&"docker-compose.yml".into()));
    }
}
