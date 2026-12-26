use crate::error::{AppError, AppResult};
use crate::models::{AuthMethod, HostSecret};
use crate::validate::{
    shell_quote, validate_hostname, validate_key_path, validate_proxy_jump, validate_username,
};
use std::env;
use std::io::{self, Write};
use std::process::Stdio;
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::{Child, Command};
use tokio::time::{timeout, Duration};

const CONNECT_TIMEOUT_SECS: u64 = 20;
const COMMAND_TIMEOUT_SECS: u64 = 60;
const ASKPASS_ENV: &str = "DOCKER_REMOTE_ASKPASS";
const SECRET_ENV: &str = "DOCKER_REMOTE_SSH_SECRET";
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// Результат удалённой команды.
#[derive(Debug, Clone)]
pub struct RemoteOutput {
    pub stdout: String,
    pub stderr: String,
    pub exit_code: i32,
}

/// Если процесс запущен как SSH_ASKPASS, печатает секрет и завершает работу.
pub fn maybe_run_askpass() -> bool {
    if env::var_os(ASKPASS_ENV).is_none() {
        return false;
    }
    match env::var(SECRET_ENV) {
        Ok(secret) if !secret.is_empty() => {
            let mut stdout = io::stdout();
            let _ = writeln!(stdout, "{secret}");
            let _ = stdout.flush();
        }
        _ => std::process::exit(1),
    }
    true
}

/// Выполняет команду на удалённом сервере и ждёт завершения.
pub async fn run_remote(secret: &HostSecret, remote_command: &str) -> AppResult<RemoteOutput> {
    let child = spawn_ssh(secret, remote_command, false).await?;
    let output = timeout(
        Duration::from_secs(COMMAND_TIMEOUT_SECS),
        child.wait_with_output(),
    )
    .await
    .map_err(|_| AppError::msg("Превышено время ожидания ответа сервера"))??;
    Ok(RemoteOutput {
        stdout: String::from_utf8_lossy(&output.stdout).to_string(),
        stderr: String::from_utf8_lossy(&output.stderr).to_string(),
        exit_code: output.status.code().unwrap_or(-1),
    })
}

/// Запускает долгоживущую SSH-команду, например поток логов.
pub async fn spawn_ssh(
    secret: &HostSecret,
    remote_command: &str,
    streaming: bool,
) -> AppResult<Child> {
    let mut command = Command::new("ssh");
    command
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    apply_auth(&mut command, secret)?;
    for arg in ssh_args(secret, remote_command, false, streaming)? {
        command.arg(arg);
    }
    sanitize_ssh_env(&mut command);
    hide_console_window(&mut command);
    command.spawn().map_err(|err| {
        AppError::msg(format!(
            "Не удалось запустить SSH: {err}. Установите клиент OpenSSH."
        ))
    })
}

/// Собирает аргументы SSH для обычной команды или интерактивного терминала.
pub fn ssh_args(
    secret: &HostSecret,
    remote_command: &str,
    tty: bool,
    streaming: bool,
) -> AppResult<Vec<String>> {
    let mut args = ssh_base_args(secret, tty, streaming)?;
    args.push(format!("{}@{}", secret.host.username, secret.host.hostname));
    args.push("--".into());
    args.push(wrap_remote_command(remote_command));
    Ok(args)
}

/// Собирает аргументы SSH для интерактивного входа без удалённой команды.
pub fn ssh_login_args(secret: &HostSecret) -> AppResult<Vec<String>> {
    let mut args = ssh_base_args(secret, true, false)?;
    args.push(format!("{}@{}", secret.host.username, secret.host.hostname));
    Ok(args)
}

fn ssh_base_args(secret: &HostSecret, tty: bool, streaming: bool) -> AppResult<Vec<String>> {
    validate_hostname(&secret.host.hostname)?;
    validate_username(&secret.host.username)?;
    let mut args = vec![
        "-p".into(),
        secret.host.port.to_string(),
        "-o".into(),
        format!("ConnectTimeout={CONNECT_TIMEOUT_SECS}"),
        "-o".into(),
        "StrictHostKeyChecking=accept-new".into(),
        "-o".into(),
        "ServerAliveInterval=15".into(),
        "-o".into(),
        "ServerAliveCountMax=3".into(),
        "-o".into(),
        "NumberOfPasswordPrompts=1".into(),
    ];
    if let Some(proxy_jump) = secret
        .host
        .proxy_jump
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        validate_proxy_jump(proxy_jump)?;
        args.push("-J".into());
        args.push(proxy_jump.to_string());
    }
    if tty {
        args.push("-tt".into());
    } else {
        args.push("-T".into());
    }
    if streaming && !tty {
        args.push("-o".into());
        args.push("RequestTTY=no".into());
    }
    Ok(args)
}

/// Применяет SSH-аутентификацию к уже собранной команде.
pub fn apply_ssh_auth(command: &mut Command, secret: &HostSecret) -> AppResult<()> {
    apply_auth(command, secret)
}

/// Убирает переменные локального sysroot из окружения SSH.
pub fn sanitize_ssh_command_env(command: &mut Command) {
    sanitize_ssh_env(command);
}

/// Оборачивает команду в login-shell и нормальный PATH.
/// В неинтерактивном SSH Docker часто отсутствует в PATH, хотя вход уже выполнен.
pub fn wrap_remote_command(remote_command: &str) -> String {
    let inner = format!(
        "export PATH=\"/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:$HOME/bin:$PATH\"; {remote_command}"
    );
    format!("bash -lc {}", shell_quote(&inner))
}

fn sanitize_ssh_env(command: &mut Command) {
    command.env_remove("LD_LIBRARY_PATH");
    command.env_remove("LIBRARY_PATH");
    command.env_remove("CPATH");
    command.env_remove("C_INCLUDE_PATH");
}

fn hide_console_window(command: &mut Command) {
    #[cfg(windows)]
    {
        command.creation_flags(CREATE_NO_WINDOW);
    }
    #[cfg(not(windows))]
    {
        let _ = command;
    }
}

/// Читает stdout построчно и передаёт строки в callback.
pub async fn read_lines<F>(child: &mut Child, mut on_line: F) -> AppResult<()>
where
    F: FnMut(String, bool),
{
    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| AppError::msg("Нет stdout у SSH-процесса"))?;
    let stderr = child
        .stderr
        .take()
        .ok_or_else(|| AppError::msg("Нет stderr у SSH-процесса"))?;
    let mut stdout_lines = BufReader::new(stdout).lines();
    let mut stderr_lines = BufReader::new(stderr).lines();
    let mut is_stdout_done = false;
    let mut is_stderr_done = false;
    while !is_stdout_done || !is_stderr_done {
        tokio::select! {
            line = stdout_lines.next_line(), if !is_stdout_done => {
                match line? {
                    Some(text) => on_line(text, false),
                    None => is_stdout_done = true,
                }
            }
            line = stderr_lines.next_line(), if !is_stderr_done => {
                match line? {
                    Some(text) => on_line(text, true),
                    None => is_stderr_done = true,
                }
            }
        }
    }
    Ok(())
}

/// Превращает ошибку SSH/Docker в понятное сообщение.
pub fn explain_remote_failure(output: &RemoteOutput) -> String {
    let combined = format!("{}\n{}", output.stderr, output.stdout);
    let lower = combined.to_lowercase();
    if lower.contains("permission denied") && !lower.contains("docker") {
        return "SSH отклонил вход. Проверьте ключ, пароль и имя пользователя.".into();
    }
    if lower.contains("host key verification failed") {
        return "Ключ сервера не совпал с сохранённым. Проверьте known_hosts.".into();
    }
    if lower.contains("connection refused") {
        return "Сервер отказал в SSH-подключении. Проверьте адрес и порт.".into();
    }
    if lower.contains("could not resolve hostname") {
        return "Не удалось найти сервер по указанному адресу.".into();
    }
    if lower.contains("no route to host") || lower.contains("network is unreachable") {
        return "Сервер недоступен по сети.".into();
    }
    if lower.contains("docker: command not found") || lower.contains("docker: not found") {
        return "На сервере не найден Docker.".into();
    }
    if lower.contains("permission denied while trying to connect to the docker") {
        return "Пользователь SSH не имеет доступа к Docker. Добавьте его в группу docker или включите sudo.".into();
    }
    if lower.contains("a password is required") || lower.contains("sudo: a password is required") {
        return "sudo запросил пароль. Разрешите пользователю выполнять docker через sudo без пароля.".into();
    }
    let text = combined.trim();
    if text.is_empty() {
        return format!("Удалённая команда завершилась с кодом {}", output.exit_code);
    }
    text.to_string()
}

fn apply_auth(command: &mut Command, secret: &HostSecret) -> AppResult<()> {
    match secret.host.auth_method {
        AuthMethod::Key => {
            command.arg("-o").arg("BatchMode=yes");
            command.arg("-o").arg("PreferredAuthentications=publickey");
            if let Some(path) = secret
                .host
                .key_path
                .as_deref()
                .filter(|value| !value.trim().is_empty())
            {
                validate_key_path(path)?;
                command.arg("-i").arg(expand_home(path));
                command.arg("-o").arg("IdentitiesOnly=yes");
            }
            if secret.key_passphrase.as_deref().unwrap_or("").is_empty() {
                return Ok(());
            }
            enable_askpass(command, secret.key_passphrase.clone().unwrap_or_default())?;
        }
        AuthMethod::Password => {
            let password = secret.password.clone().unwrap_or_default();
            if password.is_empty() {
                return Err(AppError::msg("Введите пароль SSH"));
            }
            command
                .arg("-o")
                .arg("PreferredAuthentications=password,keyboard-interactive");
            command.arg("-o").arg("PubkeyAuthentication=no");
            enable_askpass(command, password)?;
        }
    }
    Ok(())
}

fn enable_askpass(command: &mut Command, secret_value: String) -> AppResult<()> {
    let askpass = env::current_exe()
        .map_err(|err| AppError::msg(format!("Не удалось определить путь приложения: {err}")))?;
    command.env("SSH_ASKPASS", askpass);
    command.env("SSH_ASKPASS_REQUIRE", "force");
    command.env(ASKPASS_ENV, "1");
    command.env(SECRET_ENV, secret_value);
    command.env("SSH_ASKPASS_PROMPT", "none");
    #[cfg(unix)]
    {
        command.env(
            "DISPLAY",
            env::var("DISPLAY").unwrap_or_else(|_| ":0".into()),
        );
    }
    Ok(())
}

/// Собирает безопасную удалённую команду docker с экранированными аргументами.
pub fn docker_command(secret: &HostSecret, args: &[&str]) -> String {
    docker_prefixed(secret, "docker", args)
}

/// Собирает безопасную удалённую команду docker compose.
pub fn compose_command(secret: &HostSecret, args: &[&str]) -> String {
    let owned: Vec<String> = args.iter().map(|arg| (*arg).to_string()).collect();
    compose_argv(secret, &owned)
}

/// Собирает docker compose из уже подготовленных аргументов.
pub fn compose_argv(secret: &HostSecret, args: &[String]) -> String {
    let mut parts = docker_bin(secret);
    parts.push("compose".into());
    parts.extend(args.iter().map(|arg| shell_quote(arg)));
    parts.join(" ")
}

/// Возвращает префикс docker или sudo -n docker.
pub fn docker_bin(secret: &HostSecret) -> Vec<String> {
    if secret.host.use_sudo {
        vec!["sudo".into(), "-n".into(), "docker".into()]
    } else {
        vec!["docker".into()]
    }
}

fn docker_prefixed(secret: &HostSecret, _bin: &str, args: &[&str]) -> String {
    let mut parts = docker_bin(secret);
    parts.extend(args.iter().map(|arg| shell_quote(arg)));
    parts.join(" ")
}

fn expand_home(path: &str) -> String {
    let rest = path.strip_prefix("~/").or_else(|| path.strip_prefix("~\\"));
    if let Some(rest) = rest {
        if let Some(home) = dirs::home_dir() {
            return home.join(rest).to_string_lossy().to_string();
        }
    }
    path.to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wraps_remote_command_for_login_shell() {
        let actual = wrap_remote_command("docker ps");
        assert!(actual.starts_with("bash -lc "));
        assert!(actual.contains("docker ps"));
        assert!(actual.contains("/usr/bin"));
    }

    #[test]
    fn builds_interactive_login_without_remote_command() {
        let secret = HostSecret {
            host: crate::models::Host {
                id: "host-1".into(),
                name: "edge".into(),
                hostname: "10.0.0.12".into(),
                port: 2222,
                username: "deploy".into(),
                auth_method: crate::models::AuthMethod::Key,
                key_path: None,
                group: None,
                proxy_jump: Some("jump@10.0.0.1".into()),
                use_sudo: false,
            },
            password: None,
            key_passphrase: None,
        };
        let args = ssh_login_args(&secret).expect("login args");
        assert!(args.contains(&"-tt".to_string()));
        assert!(args.contains(&"-J".to_string()));
        assert!(args.contains(&"jump@10.0.0.1".to_string()));
        assert_eq!(args.last().map(String::as_str), Some("deploy@10.0.0.12"));
        assert!(!args.iter().any(|arg| arg == "--"));
        assert!(!args.iter().any(|arg| arg.contains("bash -lc")));
    }
}
