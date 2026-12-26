use crate::docker::run_checked_public;
use crate::error::{AppError, AppResult};
use crate::models::{DiskMount, DockerDiskUsage, HostDiskUsage, HostSecret};
use crate::ssh::{docker_command, run_remote};
use crate::validate::shell_quote;
use std::collections::HashMap;

/// Читает занятое место на диске сервера и в Docker.
pub async fn read_host_disk_usage(secret: &HostSecret) -> AppResult<HostDiskUsage> {
    let root = read_mount(secret, "/").await?;
    let docker_root = read_docker_root(secret).await.unwrap_or_default();
    let docker_mount = read_docker_mount(secret, &root, &docker_root).await;
    let docker = read_docker_disk(secret).await.unwrap_or_default();
    Ok(HostDiskUsage {
        root,
        docker_root,
        docker_mount,
        docker,
    })
}

/// Возвращает размеры томов по имени.
pub async fn read_volume_sizes(secret: &HostSecret) -> AppResult<HashMap<String, String>> {
    let output = run_checked_public(
        secret,
        &format!("LC_ALL=C {}", docker_command(secret, &["system", "df", "-v"])),
    )
    .await?;
    Ok(parse_volume_sizes(&output.stdout))
}

async fn read_mount(secret: &HostSecret, path: &str) -> AppResult<DiskMount> {
    validate_disk_path(path)?;
    let command = format!("LC_ALL=C df -B1 -P -- {}", shell_quote(path));
    let output = run_checked_public(secret, &command).await?;
    parse_df_output(&output.stdout).ok_or_else(|| AppError::msg("Не удалось прочитать место на диске"))
}

async fn read_docker_root(secret: &HostSecret) -> AppResult<String> {
    let output = run_checked_public(
        secret,
        &format!("LC_ALL=C {}", docker_command(secret, &["info", "--format", "{{.DockerRootDir}}"])),
    )
    .await?;
    let path = output.stdout.trim().to_string();
    validate_disk_path(&path)?;
    Ok(path)
}

async fn read_docker_mount(secret: &HostSecret, root: &DiskMount, docker_root: &str) -> Option<DiskMount> {
    if docker_root.is_empty() {
        return None;
    }
    let mount = read_mount(secret, docker_root).await.ok()?;
    if mount.mount == root.mount {
        return None;
    }
    Some(mount)
}

async fn read_docker_disk(secret: &HostSecret) -> AppResult<DockerDiskUsage> {
    let output = run_remote(
        secret,
        &format!("LC_ALL=C {}", docker_command(secret, &["system", "df"])),
    )
    .await?;
    if output.exit_code != 0 {
        return Err(AppError::msg(crate::ssh::explain_remote_failure(&output)));
    }
    parse_docker_system_df(&output.stdout).ok_or_else(|| AppError::msg("Не удалось прочитать место Docker"))
}

/// Разбирает вывод `df -B1 -P`.
pub fn parse_df_output(raw: &str) -> Option<DiskMount> {
    let line = raw.lines().map(str::trim).filter(|line| !line.is_empty()).nth(1)?;
    let parts: Vec<&str> = line.split_whitespace().collect();
    if parts.len() < 6 {
        return None;
    }
    let total_bytes = parts[1].parse::<u64>().ok()?;
    let used_bytes = parts[2].parse::<u64>().ok()?;
    let available_bytes = parts[3].parse::<u64>().ok()?;
    let used_percent = parts[4].trim_end_matches('%').parse::<f64>().ok()?;
    let mount = parts[5..].join(" ");
    Some(DiskMount {
        filesystem: parts[0].to_string(),
        mount,
        total_bytes,
        used_bytes,
        available_bytes,
        used_percent,
    })
}

/// Разбирает таблицу `docker system df`.
pub fn parse_docker_system_df(raw: &str) -> Option<DockerDiskUsage> {
    let mut usage = DockerDiskUsage::default();
    let mut found = false;
    for line in raw.lines().map(str::trim).filter(|line| !line.is_empty()) {
        let Some((kind, rest)) = split_df_type(line) else {
            continue;
        };
        let parts: Vec<&str> = rest.split_whitespace().collect();
        if parts.len() < 3 {
            continue;
        }
        let size = parse_human_size(parts[2]).unwrap_or(0);
        let reclaimable = parts.get(3).and_then(|value| parse_human_size(value)).unwrap_or(0);
        match kind {
            "Images" => {
                usage.images_bytes = size;
                usage.images_reclaimable_bytes = reclaimable;
            }
            "Containers" => {
                usage.containers_bytes = size;
                usage.containers_reclaimable_bytes = reclaimable;
            }
            "Local Volumes" => {
                usage.volumes_bytes = size;
                usage.volumes_reclaimable_bytes = reclaimable;
            }
            "Build Cache" => {
                usage.build_cache_bytes = size;
                usage.build_cache_reclaimable_bytes = reclaimable;
            }
            _ => continue,
        }
        found = true;
    }
    found.then_some(usage)
}

/// Разбирает размеры томов из `docker system df -v`.
pub fn parse_volume_sizes(raw: &str) -> HashMap<String, String> {
    let mut sizes = HashMap::new();
    let mut in_volumes = false;
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.eq_ignore_ascii_case("Local Volumes space usage:") {
            in_volumes = true;
            continue;
        }
        if !in_volumes {
            continue;
        }
        if trimmed.is_empty() || trimmed.ends_with("space usage:") {
            if !sizes.is_empty() || trimmed.ends_with("space usage:") {
                break;
            }
            continue;
        }
        if trimmed.to_ascii_uppercase().starts_with("VOLUME NAME") {
            continue;
        }
        let parts: Vec<&str> = trimmed.split_whitespace().collect();
        if parts.len() < 3 {
            continue;
        }
        sizes.insert(parts[0].to_string(), parts[parts.len() - 1].to_string());
    }
    sizes
}

/// Переводит человекочитаемый размер Docker в байты.
pub fn parse_human_size(raw: &str) -> Option<u64> {
    let token = raw.trim().split('(').next()?.trim();
    if token.is_empty() {
        return None;
    }
    let split_at = token.find(|ch: char| ch.is_ascii_alphabetic())?;
    let amount = token[..split_at].trim().parse::<f64>().ok()?;
    let unit = token[split_at..].trim();
    let multiplier = match unit.to_ascii_lowercase().as_str() {
        "b" => 1_f64,
        "kb" => 1000_f64,
        "mb" => 1000_f64.powi(2),
        "gb" => 1000_f64.powi(3),
        "tb" => 1000_f64.powi(4),
        "kib" => 1024_f64,
        "mib" => 1024_f64.powi(2),
        "gib" => 1024_f64.powi(3),
        "tib" => 1024_f64.powi(4),
        _ => return None,
    };
    if !amount.is_finite() || amount < 0.0 {
        return None;
    }
    Some((amount * multiplier).round() as u64)
}

fn split_df_type(line: &str) -> Option<(&'static str, &str)> {
    for kind in ["Images", "Containers", "Local Volumes", "Build Cache"] {
        if let Some(rest) = line.strip_prefix(kind) {
            return Some((kind, rest.trim()));
        }
    }
    None
}

fn validate_disk_path(path: &str) -> AppResult<()> {
    if path.starts_with('/') && !path.contains('\n') && !path.contains('\0') && path.len() <= 512 {
        return Ok(());
    }
    Err(AppError::msg("Путь диска содержит недопустимые символы"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_posix_df_line() {
        let raw = "Filesystem 1-blocks Used Available Capacity Mounted on\n/dev/sda1 1000 400 600 40% /\n";
        let mount = parse_df_output(raw).expect("df");
        assert_eq!(mount.filesystem, "/dev/sda1");
        assert_eq!(mount.total_bytes, 1000);
        assert_eq!(mount.used_bytes, 400);
        assert_eq!(mount.available_bytes, 600);
        assert_eq!(mount.used_percent, 40.0);
        assert_eq!(mount.mount, "/");
    }

    #[test]
    fn parses_localized_df_header() {
        let raw = "Файл.система 1-блоков Использовано Доступно Вместимость Cмонтировано в\n/dev/nvme1n1p5 502391562240 450061086720 26735157248 95% /\n";
        let mount = parse_df_output(raw).expect("df");
        assert_eq!(mount.used_bytes, 450061086720);
        assert_eq!(mount.used_percent, 95.0);
        assert_eq!(mount.mount, "/");
    }

    #[test]
    fn parses_docker_system_df_table() {
        let raw = "\
TYPE            TOTAL     ACTIVE    SIZE      RECLAIMABLE
Images          12        8         1.5GB     200MB (13%)
Containers      8         8         50MB      0B (0%)
Local Volumes   5         3         2GB       100MB (5%)
Build Cache     4         1         10MB      10MB
";
        let usage = parse_docker_system_df(raw).expect("system df");
        assert_eq!(usage.images_bytes, 1_500_000_000);
        assert_eq!(usage.containers_bytes, 50_000_000);
        assert_eq!(usage.volumes_bytes, 2_000_000_000);
        assert_eq!(usage.build_cache_bytes, 10_000_000);
        assert_eq!(usage.images_reclaimable_bytes, 200_000_000);
    }

    #[test]
    fn parses_volume_sizes_from_verbose_df() {
        let raw = "\
Local Volumes space usage:

VOLUME NAME     LINKS     SIZE
app-data        1         1.2GB
cache           0         15MB

Build cache usage:
";
        let sizes = parse_volume_sizes(raw);
        assert_eq!(sizes.get("app-data").map(String::as_str), Some("1.2GB"));
        assert_eq!(sizes.get("cache").map(String::as_str), Some("15MB"));
    }

    #[test]
    fn parses_human_sizes() {
        assert_eq!(parse_human_size("1.5GiB"), Some(1_610_612_736));
        assert_eq!(parse_human_size("0B"), Some(0));
        assert_eq!(parse_human_size("200MB (13%)"), Some(200_000_000));
    }
}
