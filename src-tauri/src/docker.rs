use crate::error::{AppError, AppResult};
use crate::models::{
    ConnectionInfo, ContainerDetails, ContainerInfo, ContainerStats, ExecResult, HostSecret,
    LogSnapshot,
};
use crate::ssh::{docker_command, explain_remote_failure, run_remote, RemoteOutput};
use crate::validate::validate_container_ref;
use serde_json::Value;

/// Проверяет SSH и доступность Docker на сервере.
pub async fn probe_connection(secret: &HostSecret) -> AppResult<ConnectionInfo> {
    let hostname = run_checked(secret, "hostname")
        .await
        .map_err(|err| AppError::msg(format!("Не удалось войти по SSH. {err}")))?;
    let version = run_checked(
        secret,
        &docker_command(secret, &["version", "--format", "{{.Server.Version}}"]),
    )
    .await
    .map_err(|err| AppError::msg(format!("SSH-вход выполнен, но Docker недоступен. {err}")))?;
    Ok(ConnectionInfo {
        host_id: secret.host.id.clone(),
        docker_version: version.stdout.trim().to_string(),
        hostname: hostname.stdout.trim().to_string(),
        cpu_count: read_cpu_count(secret).await,
    })
}

/// Возвращает число доступных ядер Docker на сервере.
pub async fn read_cpu_count(secret: &HostSecret) -> u32 {
    let output = run_checked(
        secret,
        &docker_command(secret, &["info", "--format", "{{.NCPU}}"]),
    )
    .await;
    match output {
        Ok(value) => parse_cpu_count(&value.stdout),
        Err(_) => 0,
    }
}

/// Разбирает число ядер из ответа docker info.
pub fn parse_cpu_count(raw: &str) -> u32 {
    raw.trim().parse::<u32>().ok().filter(|count| *count > 0).unwrap_or(0)
}

/// Возвращает список всех контейнеров, включая остановленные.
pub async fn list_containers(secret: &HostSecret) -> AppResult<Vec<ContainerInfo>> {
    let output = run_checked(
        secret,
        &docker_command(
            secret,
            &["ps", "-a", "--no-trunc", "--format", "{{json .}}"],
        ),
    )
    .await?;
    parse_container_list(&output.stdout)
}

/// Читает последние строки логов контейнера.
pub async fn fetch_logs(
    secret: &HostSecret,
    container_id: &str,
    tail: u32,
) -> AppResult<LogSnapshot> {
    validate_container_ref(container_id)?;
    let tail_value = tail.clamp(20, 5000).to_string();
    let output = run_checked(
        secret,
        &docker_command(
            secret,
            &["logs", "--timestamps", "--tail", &tail_value, container_id],
        ),
    )
    .await?;
    Ok(split_container_logs(&output.stdout, &output.stderr))
}

/// Оставляет в stderr только строки логов контейнера с меткой времени Docker.
pub fn split_container_logs(stdout: &str, stderr: &str) -> LogSnapshot {
    let mut container_stderr = String::new();
    for line in stderr.lines() {
        if !is_timestamped_log_line(line) {
            continue;
        }
        container_stderr.push_str(line);
        container_stderr.push('\n');
    }
    LogSnapshot {
        stdout: stdout.to_string(),
        stderr: container_stderr,
    }
}

/// Проверяет, что строка похожа на лог Docker с `--timestamps`.
pub fn is_timestamped_log_line(line: &str) -> bool {
    let bytes = line.as_bytes();
    bytes.windows(11).any(|window| {
        window[0].is_ascii_digit()
            && window[1].is_ascii_digit()
            && window[2].is_ascii_digit()
            && window[3].is_ascii_digit()
            && window[4] == b'-'
            && window[5].is_ascii_digit()
            && window[6].is_ascii_digit()
            && window[7] == b'-'
            && window[8].is_ascii_digit()
            && window[9].is_ascii_digit()
            && window[10] == b'T'
    })
}

/// Возвращает текущую нагрузку контейнеров.
pub async fn list_stats(secret: &HostSecret) -> AppResult<Vec<ContainerStats>> {
    let output = run_checked(
        secret,
        &docker_command(
            secret,
            &[
                "stats",
                "--no-stream",
                "--no-trunc",
                "--format",
                "{{json .}}",
            ],
        ),
    )
    .await?;
    parse_stats_list(&output.stdout)
}

/// Выполняет команду внутри контейнера.
pub async fn exec_in_container(
    secret: &HostSecret,
    container_id: &str,
    command: &str,
) -> AppResult<ExecResult> {
    validate_container_ref(container_id)?;
    let command = command.trim();
    if command.is_empty() {
        return Err(AppError::msg("Введите команду"));
    }
    if command.len() > 4000 {
        return Err(AppError::msg("Команда слишком длинная"));
    }
    let docker_exec =
        crate::ssh::docker_command(secret, &["exec", container_id, "sh", "-lc", command]);
    let remote = docker_exec;
    let output = run_remote(secret, &remote).await?;
    Ok(ExecResult {
        stdout: output.stdout,
        stderr: output.stderr,
        exit_code: output.exit_code,
    })
}

/// Запускает, останавливает, перезапускает или удаляет контейнер.
pub async fn container_action(
    secret: &HostSecret,
    container_id: &str,
    action: &str,
    force: bool,
) -> AppResult<String> {
    validate_container_ref(container_id)?;
    let remote = match action {
        "start" => docker_command(secret, &["start", container_id]),
        "stop" => docker_command(secret, &["stop", container_id]),
        "restart" => docker_command(secret, &["restart", container_id]),
        "pause" => docker_command(secret, &["pause", container_id]),
        "unpause" => docker_command(secret, &["unpause", container_id]),
        "remove" if force => docker_command(secret, &["rm", "-f", container_id]),
        "remove" => docker_command(secret, &["rm", container_id]),
        _ => return Err(AppError::msg("Неизвестное действие с контейнером")),
    };
    let output = run_checked(secret, &remote).await?;
    Ok(output.stdout.trim().to_string())
}

/// Возвращает подробности контейнера.
pub async fn inspect_container(
    secret: &HostSecret,
    container_id: &str,
) -> AppResult<ContainerDetails> {
    validate_container_ref(container_id)?;
    let output = run_checked(secret, &docker_command(secret, &["inspect", container_id])).await?;
    parse_inspect(&output.stdout)
}

/// Собирает удалённую команду для потока логов.
pub fn follow_logs_command(
    secret: &HostSecret,
    container_id: &str,
    tail: u32,
) -> AppResult<String> {
    validate_container_ref(container_id)?;
    let tail_value = tail.clamp(20, 2000).to_string();
    Ok(docker_command(
        secret,
        &[
            "logs",
            "-f",
            "--timestamps",
            "--tail",
            &tail_value,
            container_id,
        ],
    ))
}

/// Собирает команду интерактивной оболочки внутри контейнера.
pub fn terminal_command(secret: &HostSecret, container_id: &str) -> AppResult<String> {
    validate_container_ref(container_id)?;
    Ok(docker_command(
        secret,
        &[
            "exec",
            "-it",
            container_id,
            "sh",
            "-lc",
            "exec bash || exec sh",
        ],
    ))
}

/// Выполняет удалённую команду и требует нулевой код завершения.
pub async fn run_checked_public(
    secret: &HostSecret,
    remote_command: &str,
) -> AppResult<RemoteOutput> {
    run_checked(secret, remote_command).await
}

async fn run_checked(secret: &HostSecret, remote_command: &str) -> AppResult<RemoteOutput> {
    let output = run_remote(secret, remote_command).await?;
    if output.exit_code == 0 {
        return Ok(output);
    }
    Err(AppError::msg(explain_remote_failure(&output)))
}

fn parse_stats_list(raw: &str) -> AppResult<Vec<ContainerStats>> {
    let mut stats = Vec::new();
    for line in raw.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let value: Value = serde_json::from_str(line)?;
        stats.push(map_stats(&value));
    }
    Ok(stats)
}

fn map_stats(value: &Value) -> ContainerStats {
    ContainerStats {
        id: json_str(value, "ID"),
        name: json_str(value, "Name").trim_start_matches('/').to_string(),
        cpu_percent: json_str(value, "CPUPerc"),
        memory_usage: json_str(value, "MemUsage"),
        memory_percent: json_str(value, "MemPerc"),
        net_io: json_str(value, "NetIO"),
        block_io: json_str(value, "BlockIO"),
        pids: json_str(value, "PIDs"),
    }
}

fn parse_container_list(raw: &str) -> AppResult<Vec<ContainerInfo>> {
    let mut containers = Vec::new();
    for line in raw.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let value: Value = serde_json::from_str(line)?;
        containers.push(map_container(&value));
    }
    Ok(containers)
}

fn map_container(value: &Value) -> ContainerInfo {
    let id = json_str(value, "ID");
    let short_id = id.chars().take(12).collect();
    let names = json_str(value, "Names");
    let name = names
        .split(',')
        .next()
        .unwrap_or(&names)
        .trim()
        .trim_start_matches('/')
        .to_string();
    ContainerInfo {
        id,
        short_id,
        name,
        image: json_str(value, "Image"),
        command: json_str(value, "Command"),
        created: json_str(value, "CreatedAt"),
        status: json_str(value, "Status"),
        state: json_str(value, "State").to_lowercase(),
        ports: json_str(value, "Ports"),
        running_for: json_str(value, "RunningFor"),
        health: health_from_status(&json_str(value, "Status")),
    }
}

fn health_from_status(status: &str) -> String {
    let lower = status.to_lowercase();
    if lower.contains("unhealthy") {
        return "unhealthy".into();
    }
    if lower.contains("healthy") {
        return "healthy".into();
    }
    if lower.contains("health: starting") || lower.contains("starting") {
        return "starting".into();
    }
    String::new()
}

fn parse_inspect(raw: &str) -> AppResult<ContainerDetails> {
    let value: Value = serde_json::from_str(raw)?;
    let item = value
        .as_array()
        .and_then(|items| items.first())
        .ok_or_else(|| AppError::msg("Docker не вернул описание контейнера"))?;
    let config = item.get("Config").cloned().unwrap_or(Value::Null);
    let state = item.get("State").cloned().unwrap_or(Value::Null);
    let network = item.get("NetworkSettings").cloned().unwrap_or(Value::Null);
    let name = json_str(item, "Name").trim_start_matches('/').to_string();
    Ok(ContainerDetails {
        id: json_str(item, "Id"),
        name,
        image: json_str(&config, "Image"),
        state: json_str(&state, "Status"),
        status: json_str(&state, "Status"),
        created: json_str(item, "Created"),
        started_at: json_str(&state, "StartedAt"),
        restart_count: item
            .get("RestartCount")
            .and_then(Value::as_i64)
            .unwrap_or(0),
        platform: json_str(item, "Platform"),
        ip_address: inspect_ip_address(&network),
        mounts: collect_mounts(item),
        env: collect_string_array(config.get("Env")),
        ports: collect_ports(&network),
        health: json_str(
            &state.get("Health").cloned().unwrap_or(Value::Null),
            "Status",
        ),
    })
}

fn inspect_ip_address(network: &Value) -> String {
    let direct = json_str(network, "IPAddress");
    if !direct.is_empty() {
        return direct;
    }
    let Some(networks) = network.get("Networks").and_then(Value::as_object) else {
        return String::new();
    };
    for item in networks.values() {
        let ip = json_str(item, "IPAddress");
        if !ip.is_empty() {
            return ip;
        }
    }
    String::new()
}

fn collect_mounts(item: &Value) -> Vec<String> {
    item.get("Mounts")
        .and_then(Value::as_array)
        .map(|mounts| {
            mounts
                .iter()
                .map(|mount| {
                    let source = json_str(mount, "Source");
                    let dest = json_str(mount, "Destination");
                    format!("{source} → {dest}")
                })
                .collect()
        })
        .unwrap_or_default()
}

fn collect_ports(network: &Value) -> Vec<String> {
    let mut ports = Vec::new();
    let Some(map) = network.get("Ports").and_then(Value::as_object) else {
        return ports;
    };
    for (container_port, bindings) in map {
        match bindings.as_array() {
            Some(items) if !items.is_empty() => {
                for binding in items {
                    let host_ip = json_str(binding, "HostIp");
                    let host_port = json_str(binding, "HostPort");
                    ports.push(format!("{host_ip}:{host_port} → {container_port}"));
                }
            }
            _ => ports.push(container_port.clone()),
        }
    }
    ports
}

fn collect_string_array(value: Option<&Value>) -> Vec<String> {
    value
        .and_then(Value::as_array)
        .map(|items| {
            items
                .iter()
                .filter_map(Value::as_str)
                .map(ToOwned::to_owned)
                .collect()
        })
        .unwrap_or_default()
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
    fn parses_docker_ps_line() {
        let raw = r#"{"Command":"\"nginx\"","CreatedAt":"2026-01-01","ID":"abcdef1234567890","Image":"nginx:latest","Names":"web","Ports":"80/tcp","RunningFor":"2 days","State":"running","Status":"Up 2 days"}"#;
        let containers = parse_container_list(raw).expect("parse");
        assert_eq!(containers.len(), 1);
        assert_eq!(containers[0].name, "web");
        assert_eq!(containers[0].short_id, "abcdef123456");
        assert_eq!(containers[0].state, "running");
    }

    #[test]
    fn parses_docker_stats_line() {
        let raw = r#"{"BlockIO":"0B / 0B","CPUPerc":"1.25%","ID":"abcdef1234567890","MemPerc":"2.50%","MemUsage":"10MiB / 1GiB","Name":"web","NetIO":"1kB / 2kB","PIDs":"8"}"#;
        let stats = parse_stats_list(raw).expect("parse");
        assert_eq!(stats.len(), 1);
        assert_eq!(stats[0].name, "web");
        assert_eq!(stats[0].cpu_percent, "1.25%");
        assert_eq!(stats[0].memory_usage, "10MiB / 1GiB");
    }

    #[test]
    fn parses_cpu_count() {
        assert_eq!(parse_cpu_count("8\n"), 8);
        assert_eq!(parse_cpu_count("0"), 0);
        assert_eq!(parse_cpu_count("n/a"), 0);
    }

    #[test]
    fn keeps_timestamped_container_stderr() {
        let snapshot = split_container_logs(
            "2026-12-23T12:00:00.000000000Z hello\n",
            "Warning: Permanently added host\n2026-12-23T12:00:01.000000000Z kafka\n",
        );
        assert!(snapshot.stdout.contains("hello"));
        assert_eq!(snapshot.stderr, "2026-12-23T12:00:01.000000000Z kafka\n");
    }
}
