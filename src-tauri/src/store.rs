use crate::error::{AppError, AppResult};
use crate::models::{Host, SettingsBundle};
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

/// Возвращает каталог конфигурации приложения.
pub fn config_dir() -> AppResult<PathBuf> {
    let base = dirs::config_dir()
        .ok_or_else(|| AppError::msg("Не удалось определить каталог конфигурации"))?;
    Ok(base.join("docker-remote"))
}

/// Возвращает путь к файлу со списком серверов.
pub fn hosts_path() -> AppResult<PathBuf> {
    Ok(config_dir()?.join("hosts.json"))
}

/// Читает сохранённые серверы с диска.
pub fn load_hosts() -> AppResult<Vec<Host>> {
    let path = hosts_path()?;
    if !path.exists() {
        return Ok(Vec::new());
    }
    let raw = fs::read_to_string(path)?;
    if raw.trim().is_empty() {
        return Ok(Vec::new());
    }
    Ok(serde_json::from_str(&raw)?)
}

/// Сохраняет список серверов на диск.
pub fn save_hosts(hosts: &[Host]) -> AppResult<()> {
    let dir = config_dir()?;
    fs::create_dir_all(&dir)?;
    let path = hosts_path()?;
    let raw = serde_json::to_string_pretty(hosts)?;
    fs::write(&path, raw)?;
    restrict_file_permissions(&path)?;
    Ok(())
}

/// Ограничивает доступ к файлу настроек текущим пользователем.
pub fn restrict_file_permissions(path: &std::path::Path) -> AppResult<()> {
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(path, fs::Permissions::from_mode(0o600))?;
    }
    #[cfg(not(unix))]
    {
        let _ = path;
    }
    Ok(())
}

/// Собирает пакет настроек без паролей.
pub fn build_settings_bundle(hosts: &[Host]) -> SettingsBundle {
    SettingsBundle {
        version: 1,
        exported_at: now_stamp(),
        hosts: hosts.to_vec(),
    }
}

/// Сохраняет настройки в каталог загрузок и возвращает путь к файлу.
pub fn export_settings(hosts: &[Host]) -> AppResult<String> {
    let bundle = build_settings_bundle(hosts);
    let stamp = bundle.exported_at.replace(':', "-");
    let file_name = format!("docker-remote-settings-{stamp}.json");
    let raw = serde_json::to_string_pretty(&bundle)?;
    export_logs(&file_name, &raw)
}

/// Разбирает файл настроек: пакет с версией или простой список серверов.
pub fn parse_settings_bundle(raw: &str) -> AppResult<SettingsBundle> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(AppError::msg("Файл настроек пуст"));
    }
    if trimmed.starts_with('[') {
        let hosts: Vec<Host> = serde_json::from_str(trimmed)?;
        return Ok(SettingsBundle {
            version: 1,
            exported_at: now_stamp(),
            hosts,
        });
    }
    let bundle: SettingsBundle = serde_json::from_str(trimmed)?;
    if bundle.version == 0 {
        return Err(AppError::msg("Некорректная версия файла настроек"));
    }
    Ok(bundle)
}

/// Сохраняет текст логов в каталог загрузок и возвращает путь к файлу.
pub fn export_logs(file_name: &str, content: &str) -> AppResult<String> {
    let safe_name = sanitize_file_name(file_name);
    let dir = dirs::download_dir()
        .or_else(dirs::home_dir)
        .ok_or_else(|| AppError::msg("Не удалось определить каталог для сохранения логов"))?;
    fs::create_dir_all(&dir)?;
    let path = dir.join(safe_name);
    fs::write(&path, content)?;
    Ok(path.to_string_lossy().to_string())
}

/// Оставляет в имени файла только безопасные символы.
fn sanitize_file_name(file_name: &str) -> String {
    let cleaned: String = file_name
        .chars()
        .map(|ch| {
            if ch.is_ascii_alphanumeric() || ch == '-' || ch == '_' || ch == '.' {
                ch
            } else {
                '-'
            }
        })
        .collect();
    let trimmed = cleaned.trim_matches('-');
    if trimmed.is_empty() {
        "container-logs.txt".into()
    } else {
        trimmed.to_string()
    }
}

fn now_stamp() -> String {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|value| value.as_secs().to_string())
        .unwrap_or_else(|_| "0".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::AuthMethod;

    #[test]
    fn parses_hosts_array_and_bundle() {
        let hosts_raw = r#"[{"id":"1","name":"zabbix","hostname":"10.0.0.8","port":22,"username":"root","authMethod":"password","keyPath":null}]"#;
        let from_array = parse_settings_bundle(hosts_raw).expect("array");
        assert_eq!(from_array.hosts.len(), 1);
        assert_eq!(from_array.hosts[0].auth_method, AuthMethod::Password);

        let bundle_raw = r#"{"version":1,"exportedAt":"1","hosts":[]}"#;
        let from_bundle = parse_settings_bundle(bundle_raw).expect("bundle");
        assert_eq!(from_bundle.hosts.len(), 0);
    }
}
