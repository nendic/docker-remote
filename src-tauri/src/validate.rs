use crate::error::{AppError, AppResult};
use regex::Regex;
use std::sync::OnceLock;

/// Экранирует строку для безопасной передачи в удалённый shell.
pub fn shell_quote(value: &str) -> String {
    format!("'{}'", value.replace('\'', "'\\''"))
}

/// Проверяет имя хоста или IP-адрес.
pub fn validate_hostname(hostname: &str) -> AppResult<()> {
    let hostname = hostname.trim();
    if hostname.is_empty() {
        return Err(AppError::msg("Укажите адрес сервера"));
    }
    if hostname.len() > 253 {
        return Err(AppError::msg("Адрес сервера слишком длинный"));
    }
    if hostname_regex().is_match(hostname) {
        return Ok(());
    }
    Err(AppError::msg("Адрес сервера содержит недопустимые символы"))
}

/// Проверяет имя пользователя SSH.
pub fn validate_username(username: &str) -> AppResult<()> {
    let username = username.trim();
    if username.is_empty() {
        return Err(AppError::msg("Укажите имя пользователя"));
    }
    if username_regex().is_match(username) {
        return Ok(());
    }
    Err(AppError::msg(
        "Имя пользователя содержит недопустимые символы",
    ))
}

/// Проверяет идентификатор или имя контейнера.
pub fn validate_container_ref(container_ref: &str) -> AppResult<()> {
    let container_ref = container_ref.trim();
    if container_ref.is_empty() {
        return Err(AppError::msg("Не указан контейнер"));
    }
    if container_regex().is_match(container_ref) {
        return Ok(());
    }
    Err(AppError::msg("Некорректный идентификатор контейнера"))
}

/// Проверяет имя образа, тома, сети или Compose-проекта.
pub fn validate_resource_ref(value: &str) -> AppResult<()> {
    let value = value.trim();
    if value.is_empty() {
        return Err(AppError::msg("Не указан ресурс Docker"));
    }
    if value.len() > 255 {
        return Err(AppError::msg("Имя ресурса слишком длинное"));
    }
    if resource_regex().is_match(value) {
        return Ok(());
    }
    Err(AppError::msg("Некорректное имя ресурса Docker"))
}

/// Проверяет значение ProxyJump.
pub fn validate_proxy_jump(value: &str) -> AppResult<()> {
    let value = value.trim();
    if value.is_empty() {
        return Ok(());
    }
    if value.starts_with('-') || value.contains('\0') || value.contains('\n') || value.contains(' ') {
        return Err(AppError::msg("ProxyJump содержит недопустимые символы"));
    }
    for hop in value.split(',') {
        if hop.is_empty() || !proxy_jump_regex().is_match(hop) {
            return Err(AppError::msg(
                "ProxyJump должен быть в виде host, user@host или user@host:port",
            ));
        }
    }
    Ok(())
}

/// Проверяет путь к файлу Compose или рабочему каталогу проекта.
pub fn validate_compose_path(value: &str) -> AppResult<()> {
    let value = value.trim();
    if value.is_empty() {
        return Err(AppError::msg("Не указан путь Compose"));
    }
    if value.len() > 4096 {
        return Err(AppError::msg("Путь Compose слишком длинный"));
    }
    if value.contains('\0') || value.contains('\n') || value.contains('\r') {
        return Err(AppError::msg("Путь Compose содержит недопустимые символы"));
    }
    if value.split('/').any(|part| part == "..") {
        return Err(AppError::msg("Путь Compose содержит недопустимые символы"));
    }
    if compose_path_regex().is_match(value) {
        return Ok(());
    }
    Err(AppError::msg("Некорректный путь Compose"))
}

/// Проверяет путь к SSH-ключу.
pub fn validate_key_path(path: &str) -> AppResult<()> {
    let path = path.trim();
    if path.is_empty() {
        return Err(AppError::msg("Укажите путь к SSH-ключу"));
    }
    if path.contains('\0') || path.contains('\n') {
        return Err(AppError::msg("Путь к ключу содержит недопустимые символы"));
    }
    Ok(())
}

fn hostname_regex() -> &'static Regex {
    static REGEX: OnceLock<Regex> = OnceLock::new();
    REGEX.get_or_init(|| Regex::new(r"^[A-Za-z0-9._:-]+$").expect("hostname regex"))
}

fn username_regex() -> &'static Regex {
    static REGEX: OnceLock<Regex> = OnceLock::new();
    REGEX.get_or_init(|| Regex::new(r"^[A-Za-z0-9._-]+$").expect("username regex"))
}

fn container_regex() -> &'static Regex {
    static REGEX: OnceLock<Regex> = OnceLock::new();
    REGEX.get_or_init(|| Regex::new(r"^[A-Za-z0-9][A-Za-z0-9_.-]+$").expect("container regex"))
}

fn resource_regex() -> &'static Regex {
    static REGEX: OnceLock<Regex> = OnceLock::new();
    REGEX.get_or_init(|| Regex::new(r"^[A-Za-z0-9][A-Za-z0-9_./:@+-]*$").expect("resource regex"))
}

fn proxy_jump_regex() -> &'static Regex {
    static REGEX: OnceLock<Regex> = OnceLock::new();
    REGEX.get_or_init(|| {
        Regex::new(r"^(?:[A-Za-z0-9._-]+@)?[A-Za-z0-9._:-]+(?::[0-9]{1,5})?$").expect("proxy jump regex")
    })
}

fn compose_path_regex() -> &'static Regex {
    static REGEX: OnceLock<Regex> = OnceLock::new();
    REGEX.get_or_init(|| Regex::new(r"^[A-Za-z0-9_./:@+ -]+$").expect("compose path regex"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn quotes_single_quotes() {
        let actual = shell_quote("echo 'hello'");
        assert_eq!(actual, "'echo '\\''hello'\\'''");
    }

    #[test]
    fn accepts_container_id() {
        assert!(validate_container_ref("a1b2c3d4e5f6").is_ok());
        assert!(validate_container_ref("web_app.1").is_ok());
        assert!(validate_container_ref("bad id").is_err());
        assert!(validate_container_ref("../etc").is_err());
    }

    #[test]
    fn accepts_proxy_jump_hops() {
        assert!(validate_proxy_jump("").is_ok());
        assert!(validate_proxy_jump("bastion").is_ok());
        assert!(validate_proxy_jump("user@10.0.0.8:2222").is_ok());
        assert!(validate_proxy_jump("user@hop1,user@hop2:22").is_ok());
        assert!(validate_proxy_jump("-oProxyCommand=id").is_err());
        assert!(validate_proxy_jump("host name").is_err());
    }

    #[test]
    fn accepts_compose_paths() {
        assert!(validate_compose_path("docker-compose.yml").is_ok());
        assert!(validate_compose_path("/home/malinovskim/dockers/keydb/docker-compose.yml").is_ok());
        assert!(validate_compose_path("../secret.yml").is_err());
        assert!(validate_compose_path("/tmp/foo;rm").is_err());
    }
}
