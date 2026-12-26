use crate::error::{AppError, AppResult};
use crate::models::SshConfigHost;
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

/// Читает пользовательский ~/.ssh/config и возвращает обычные хосты.
pub fn load_ssh_config_hosts() -> AppResult<Vec<SshConfigHost>> {
    let path = ssh_config_path()?;
    if !path.exists() {
        return Ok(Vec::new());
    }
    let raw = fs::read_to_string(path)?;
    Ok(parse_ssh_config(&raw))
}

fn ssh_config_path() -> AppResult<PathBuf> {
    let home =
        dirs::home_dir().ok_or_else(|| AppError::msg("Не удалось определить домашний каталог"))?;
    Ok(home.join(".ssh").join("config"))
}

fn parse_ssh_config(raw: &str) -> Vec<SshConfigHost> {
    let mut hosts = Vec::new();
    let mut current_names: Vec<String> = Vec::new();
    let mut values: HashMap<String, String> = HashMap::new();
    for line in raw.lines() {
        let line = strip_comment(line).trim();
        if line.is_empty() {
            continue;
        }
        let Some((key, value)) = split_directive(line) else {
            continue;
        };
        if key.eq_ignore_ascii_case("host") {
            push_hosts(&mut hosts, &current_names, &values);
            current_names = value.split_whitespace().map(ToOwned::to_owned).collect();
            values.clear();
            continue;
        }
        if current_names.is_empty() {
            continue;
        }
        values.insert(key.to_ascii_lowercase(), value);
    }
    push_hosts(&mut hosts, &current_names, &values);
    hosts
}

fn push_hosts(hosts: &mut Vec<SshConfigHost>, names: &[String], values: &HashMap<String, String>) {
    for name in names {
        if !is_plain_host_alias(name) {
            continue;
        }
        let hostname = values
            .get("hostname")
            .cloned()
            .filter(|value| !value.is_empty())
            .unwrap_or_else(|| name.clone());
        let port = values
            .get("port")
            .and_then(|value| value.parse::<u16>().ok())
            .unwrap_or(22);
        let username = values
            .get("user")
            .cloned()
            .filter(|value| !value.is_empty())
            .unwrap_or_else(|| "root".into());
        hosts.push(SshConfigHost {
            name: name.clone(),
            hostname,
            port,
            username,
            key_path: values.get("identityfile").cloned(),
            proxy_jump: values.get("proxyjump").cloned(),
        });
    }
}

fn is_plain_host_alias(name: &str) -> bool {
    !name.is_empty() && !name.contains('*') && !name.contains('?') && !name.starts_with('!')
}

fn strip_comment(line: &str) -> &str {
    line.split('#').next().unwrap_or(line)
}

fn split_directive(line: &str) -> Option<(String, String)> {
    let mut parts = line.splitn(2, |ch: char| ch.is_whitespace() || ch == '=');
    let key = parts.next()?.trim();
    let value = parts.next()?.trim().trim_matches('"').to_string();
    if key.is_empty() || value.is_empty() {
        return None;
    }
    Some((key.to_string(), value))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_plain_hosts_and_skips_patterns() {
        let raw = "
Host *
  User skip
Host zabbix
  HostName 10.0.0.8
  User malinovskim
  Port 22
  IdentityFile ~/.ssh/id_rsa
  ProxyJump jump@10.0.0.1
Host wild*
  HostName 1.1.1.1
";
        let hosts = parse_ssh_config(raw);
        assert_eq!(hosts.len(), 1);
        assert_eq!(hosts[0].name, "zabbix");
        assert_eq!(hosts[0].hostname, "10.0.0.8");
        assert_eq!(hosts[0].proxy_jump.as_deref(), Some("jump@10.0.0.1"));
    }
}
