use crate::audit;
use crate::docker;
use crate::error::{AppError, AppResult};
use crate::models::{
    AuditEntry, AuthMethod, ComposeProject, ConnectionInfo, ContainerDetails, ContainerInfo,
    ContainerStats, ExecResult, Host, HostInput, HostSecret, HostSummary, ImageInfo, LogChunk,
    LogSnapshot, NetworkInfo, SettingsInfo, SshConfigHost, VolumeInfo,
};
use crate::resources;
use crate::secrets;
use crate::ssh::{read_lines, spawn_ssh};
use crate::ssh_config;
use crate::store;
use crate::terminal::{self, TerminalMap};
use crate::validate::{
    validate_hostname, validate_key_path, validate_proxy_jump, validate_username,
};
use std::collections::HashMap;
use std::sync::Arc;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::Mutex;
use uuid::Uuid;

/// Общее состояние приложения: серверы, активные сессии и потоки логов.
pub struct AppState {
    pub hosts: Mutex<Vec<Host>>,
    pub sessions: Mutex<HashMap<String, HostSecret>>,
    pub log_tasks: Mutex<HashMap<String, tokio::task::JoinHandle<()>>>,
    pub terminals: TerminalMap,
}

impl AppState {
    /// Загружает серверы с диска при старте.
    pub fn load() -> AppResult<Self> {
        Ok(Self {
            hosts: Mutex::new(store::load_hosts()?),
            sessions: Mutex::new(HashMap::new()),
            log_tasks: Mutex::new(HashMap::new()),
            terminals: TerminalMap::new(HashMap::new()),
        })
    }
}

/// Возвращает сохранённые серверы.
#[tauri::command]
pub async fn list_hosts(state: State<'_, Arc<AppState>>) -> Result<Vec<Host>, String> {
    let hosts = store::load_hosts().map_err(String::from)?;
    *state.hosts.lock().await = hosts.clone();
    Ok(hosts)
}

/// Создаёт или обновляет сервер.
#[tauri::command]
pub async fn save_host(state: State<'_, Arc<AppState>>, input: HostInput) -> Result<Host, String> {
    save_host_inner(&state, input).await.map_err(Into::into)
}

/// Удаляет сервер и закрывает его сессию.
#[tauri::command]
pub async fn delete_host(state: State<'_, Arc<AppState>>, host_id: String) -> Result<(), String> {
    delete_host_inner(&state, &host_id)
        .await
        .map_err(Into::into)
}

/// Подключается к серверу и проверяет Docker.
#[tauri::command]
pub async fn connect_host(
    state: State<'_, Arc<AppState>>,
    host_id: String,
    password: Option<String>,
    key_passphrase: Option<String>,
    remember_days: Option<u32>,
) -> Result<ConnectionInfo, String> {
    connect_host_inner(&state, &host_id, password, key_passphrase, remember_days)
        .await
        .map_err(Into::into)
}

/// Закрывает сессию сервера.
#[tauri::command]
pub async fn disconnect_host(
    state: State<'_, Arc<AppState>>,
    host_id: String,
) -> Result<(), String> {
    stop_logs_for_host(&state, &host_id).await;
    state.sessions.lock().await.remove(&host_id);
    Ok(())
}

/// Возвращает контейнеры выбранного сервера.
#[tauri::command]
pub async fn list_containers(
    state: State<'_, Arc<AppState>>,
    host_id: String,
) -> Result<Vec<ContainerInfo>, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    docker::list_containers(&secret).await.map_err(Into::into)
}

/// Читает снимок логов контейнера.
#[tauri::command]
pub async fn fetch_logs(
    state: State<'_, Arc<AppState>>,
    host_id: String,
    container_id: String,
    tail: Option<u32>,
) -> Result<LogSnapshot, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    docker::fetch_logs(&secret, &container_id, tail.unwrap_or(400))
        .await
        .map_err(Into::into)
}

/// Возвращает занятое место на диске выбранного сервера.
#[tauri::command]
pub async fn host_disk_usage(
    state: State<'_, Arc<AppState>>,
    host_id: String,
) -> Result<crate::models::HostDiskUsage, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    crate::disk::read_host_disk_usage(&secret)
        .await
        .map_err(Into::into)
}

/// Возвращает число ядер Docker на выбранном сервере.
#[tauri::command]
pub async fn host_cpu_count(
    state: State<'_, Arc<AppState>>,
    host_id: String,
) -> Result<u32, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    Ok(docker::read_cpu_count(&secret).await)
}

/// Возвращает текущую нагрузку контейнеров.
#[tauri::command]
pub async fn list_stats(
    state: State<'_, Arc<AppState>>,
    host_id: String,
) -> Result<Vec<ContainerStats>, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    docker::list_stats(&secret).await.map_err(Into::into)
}

/// Сохраняет логи контейнера в каталог загрузок.
#[tauri::command]
pub fn export_logs(file_name: String, content: String) -> Result<String, String> {
    store::export_logs(&file_name, &content).map_err(Into::into)
}

/// Запускает поток логов и шлёт фрагменты в интерфейс.
#[tauri::command]
pub async fn start_log_stream(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    host_id: String,
    container_id: String,
    tail: Option<u32>,
) -> Result<(), String> {
    start_log_stream_inner(app, &state, host_id, container_id, tail.unwrap_or(200))
        .await
        .map_err(Into::into)
}

/// Останавливает поток логов контейнера.
#[tauri::command]
pub async fn stop_log_stream(
    state: State<'_, Arc<AppState>>,
    host_id: String,
    container_id: String,
) -> Result<(), String> {
    stop_log_task(&state, &stream_key(&host_id, &container_id)).await;
    Ok(())
}

/// Выполняет команду внутри контейнера.
#[tauri::command]
pub async fn exec_command(
    state: State<'_, Arc<AppState>>,
    host_id: String,
    container_id: String,
    command: String,
) -> Result<ExecResult, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    let result = docker::exec_in_container(&secret, &container_id, &command).await;
    audit_result(
        &secret.host.name,
        "exec",
        &format!("{container_id}: {command}"),
        &result,
    );
    result.map_err(Into::into)
}

/// Выполняет действие над контейнером.
#[tauri::command]
pub async fn container_action(
    state: State<'_, Arc<AppState>>,
    host_id: String,
    container_id: String,
    action: String,
    force: Option<bool>,
) -> Result<String, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    let result =
        docker::container_action(&secret, &container_id, &action, force.unwrap_or(false)).await;
    audit_result(&secret.host.name, &action, &container_id, &result);
    result.map_err(Into::into)
}

/// Возвращает подробности контейнера.
#[tauri::command]
pub async fn inspect_container(
    state: State<'_, Arc<AppState>>,
    host_id: String,
    container_id: String,
) -> Result<ContainerDetails, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    docker::inspect_container(&secret, &container_id)
        .await
        .map_err(Into::into)
}

/// Удаляет сохранённый пароль сервера.
#[tauri::command]
pub async fn forget_secret(host_id: String) -> Result<(), String> {
    secrets::delete_secret(&host_id).map_err(Into::into)
}

/// Проверяет, сохранён ли пароль сервера.
#[tauri::command]
pub async fn has_saved_secret(host_id: String) -> Result<bool, String> {
    secrets::has_secret(&host_id).map_err(Into::into)
}

/// Читает хосты из ~/.ssh/config.
#[tauri::command]
pub fn import_ssh_config() -> Result<Vec<SshConfigHost>, String> {
    ssh_config::load_ssh_config_hosts().map_err(Into::into)
}

/// Возвращает журнал действий.
#[tauri::command]
pub fn list_audit() -> Result<Vec<AuditEntry>, String> {
    audit::list_audit().map_err(Into::into)
}

/// Возвращает сводку по всем серверам.
#[tauri::command]
pub async fn list_host_summaries(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<HostSummary>, String> {
    list_host_summaries_inner(&state).await.map_err(Into::into)
}

/// Возвращает образы сервера.
#[tauri::command]
pub async fn list_images(
    state: State<'_, Arc<AppState>>,
    host_id: String,
) -> Result<Vec<ImageInfo>, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    resources::list_images(&secret).await.map_err(Into::into)
}

/// Скачивает образ.
#[tauri::command]
pub async fn pull_image(
    state: State<'_, Arc<AppState>>,
    host_id: String,
    image: String,
) -> Result<String, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    let result = resources::pull_image(&secret, &image).await;
    audit_result(&secret.host.name, "pull", &image, &result);
    result.map_err(Into::into)
}

/// Удаляет образ.
#[tauri::command]
pub async fn remove_image(
    state: State<'_, Arc<AppState>>,
    host_id: String,
    image: String,
) -> Result<String, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    let result = resources::remove_image(&secret, &image).await;
    audit_result(&secret.host.name, "rmi", &image, &result);
    result.map_err(Into::into)
}

/// Возвращает тома сервера.
#[tauri::command]
pub async fn list_volumes(
    state: State<'_, Arc<AppState>>,
    host_id: String,
) -> Result<Vec<VolumeInfo>, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    resources::list_volumes(&secret).await.map_err(Into::into)
}

/// Удаляет том.
#[tauri::command]
pub async fn remove_volume(
    state: State<'_, Arc<AppState>>,
    host_id: String,
    name: String,
) -> Result<String, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    let result = resources::remove_volume(&secret, &name).await;
    audit_result(&secret.host.name, "volume-rm", &name, &result);
    result.map_err(Into::into)
}

/// Возвращает сети сервера.
#[tauri::command]
pub async fn list_networks(
    state: State<'_, Arc<AppState>>,
    host_id: String,
) -> Result<Vec<NetworkInfo>, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    resources::list_networks(&secret).await.map_err(Into::into)
}

/// Возвращает Compose-проекты.
#[tauri::command]
pub async fn list_compose(
    state: State<'_, Arc<AppState>>,
    host_id: String,
) -> Result<Vec<ComposeProject>, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    resources::list_compose(&secret).await.map_err(Into::into)
}

/// Выполняет действие Compose.
#[tauri::command]
pub async fn compose_action(
    state: State<'_, Arc<AppState>>,
    host_id: String,
    project: String,
    action: String,
) -> Result<String, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    let result = resources::compose_action(&secret, &project, &action).await;
    audit_result(
        &secret.host.name,
        &format!("compose-{action}"),
        &project,
        &result,
    );
    result.map_err(Into::into)
}

/// Читает логи Compose-проекта.
#[tauri::command]
pub async fn compose_logs(
    state: State<'_, Arc<AppState>>,
    host_id: String,
    project: String,
) -> Result<LogSnapshot, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    resources::compose_logs(&secret, &project)
        .await
        .map_err(Into::into)
}

/// Запускает интерактивный терминал контейнера.
#[tauri::command]
pub async fn start_terminal(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    host_id: String,
    container_id: String,
) -> Result<String, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    let session_id = terminal::start_terminal(app, &state.terminals, &secret, &container_id)
        .await
        .map_err(String::from)?;
    let _ = audit::append_audit(&secret.host.name, "terminal", &container_id, "ok");
    Ok(session_id)
}

/// Запускает интерактивный терминал сервера.
#[tauri::command]
pub async fn start_host_terminal(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    host_id: String,
) -> Result<String, String> {
    let secret = session_secret(&state, &host_id)
        .await
        .map_err(String::from)?;
    let session_id = terminal::start_host_terminal(app, &state.terminals, &secret)
        .await
        .map_err(String::from)?;
    let _ = audit::append_audit(&secret.host.name, "host-terminal", &secret.host.name, "ok");
    Ok(session_id)
}

/// Пишет данные в терминал.
#[tauri::command]
pub async fn write_terminal(
    state: State<'_, Arc<AppState>>,
    session_id: String,
    data: String,
) -> Result<(), String> {
    terminal::write_terminal(&state.terminals, &session_id, &data)
        .await
        .map_err(Into::into)
}

/// Меняет размер терминала.
#[tauri::command]
pub async fn resize_terminal(
    state: State<'_, Arc<AppState>>,
    session_id: String,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    terminal::resize_terminal(&state.terminals, &session_id, cols, rows)
        .await
        .map_err(Into::into)
}

/// Закрывает терминал.
#[tauri::command]
pub async fn stop_terminal(
    state: State<'_, Arc<AppState>>,
    session_id: String,
) -> Result<(), String> {
    terminal::stop_terminal(&state.terminals, &session_id)
        .await
        .map_err(Into::into)
}

/// Возвращает путь к каталогу настроек.
#[tauri::command]
pub async fn settings_info(state: State<'_, Arc<AppState>>) -> Result<SettingsInfo, String> {
    let hosts = store::load_hosts().map_err(String::from)?;
    *state.hosts.lock().await = hosts.clone();
    Ok(SettingsInfo {
        config_dir: store::config_dir()
            .map_err(String::from)?
            .to_string_lossy()
            .to_string(),
        hosts_count: hosts.len() as u32,
        app_version: env!("CARGO_PKG_VERSION").to_string(),
    })
}

/// Экспортирует настройки серверов без паролей.
#[tauri::command]
pub async fn export_settings(state: State<'_, Arc<AppState>>) -> Result<String, String> {
    let hosts = store::load_hosts().map_err(String::from)?;
    *state.hosts.lock().await = hosts.clone();
    store::export_settings(&hosts).map_err(Into::into)
}

/// Импортирует настройки серверов.
#[tauri::command]
pub async fn import_settings(
    state: State<'_, Arc<AppState>>,
    content: String,
    replace: bool,
) -> Result<Vec<Host>, String> {
    import_settings_inner(&state, &content, replace)
        .await
        .map_err(Into::into)
}

async fn import_settings_inner(
    state: &AppState,
    content: &str,
    replace: bool,
) -> AppResult<Vec<Host>> {
    let bundle = store::parse_settings_bundle(content)?;
    let mut imported = Vec::new();
    for host in bundle.hosts {
        imported.push(normalize_imported_host(host)?);
    }
    let mut hosts = state.hosts.lock().await;
    if replace {
        let imported_ids: std::collections::HashSet<String> =
            imported.iter().map(|host| host.id.clone()).collect();
        for host in hosts.iter() {
            if !imported_ids.contains(&host.id) {
                secrets::delete_secret(&host.id)?;
                state.sessions.lock().await.remove(&host.id);
            }
        }
        *hosts = imported;
    } else {
        for host in imported {
            if let Some(existing) = hosts.iter_mut().find(|item| item.id == host.id) {
                if host_identity_changed(existing, &host) {
                    secrets::delete_secret(&host.id)?;
                }
                *existing = host;
            } else if let Some(existing) = hosts.iter_mut().find(|item| same_endpoint(item, &host))
            {
                let old_id = existing.id.clone();
                secrets::delete_secret(&old_id)?;
                *existing = Host { id: old_id, ..host };
            } else {
                hosts.push(host);
            }
        }
    }
    store::save_hosts(&hosts)?;
    Ok(hosts.clone())
}

fn normalize_imported_host(mut host: Host) -> AppResult<Host> {
    validate_hostname(&host.hostname)?;
    validate_username(&host.username)?;
    if host.name.trim().is_empty() {
        return Err(AppError::msg("В файле настроек есть сервер без названия"));
    }
    if host.port == 0 {
        return Err(AppError::msg(
            "В файле настроек указан некорректный порт SSH",
        ));
    }
    if let Some(path) = host.key_path.as_deref() {
        if !path.trim().is_empty() {
            validate_key_path(path)?;
        }
    }
    if let Some(proxy_jump) = host.proxy_jump.as_deref() {
        validate_proxy_jump(proxy_jump)?;
    }
    if host.id.trim().is_empty() {
        host.id = Uuid::new_v4().to_string();
    }
    host.name = host.name.trim().to_string();
    host.hostname = host.hostname.trim().to_string();
    host.username = host.username.trim().to_string();
    Ok(host)
}

fn same_endpoint(left: &Host, right: &Host) -> bool {
    left.hostname == right.hostname && left.port == right.port && left.username == right.username
}

async fn save_host_inner(state: &AppState, input: HostInput) -> AppResult<Host> {
    validate_hostname(&input.hostname)?;
    validate_username(&input.username)?;
    if input.name.trim().is_empty() {
        return Err(AppError::msg("Укажите название сервера"));
    }
    if input.port == 0 {
        return Err(AppError::msg("Укажите корректный порт SSH"));
    }
    if input.auth_method == AuthMethod::Key {
        if let Some(path) = input.key_path.as_deref() {
            if !path.trim().is_empty() {
                validate_key_path(path)?;
            }
        }
    }
    if let Some(proxy_jump) = input.proxy_jump.as_deref() {
        validate_proxy_jump(proxy_jump)?;
    }
    let host = Host {
        id: input
            .id
            .filter(|value| !value.is_empty())
            .unwrap_or_else(|| Uuid::new_v4().to_string()),
        name: input.name.trim().to_string(),
        hostname: input.hostname.trim().to_string(),
        port: input.port,
        username: input.username.trim().to_string(),
        auth_method: input.auth_method,
        key_path: input
            .key_path
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty()),
        group: input
            .group
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty()),
        proxy_jump: input
            .proxy_jump
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty()),
        use_sudo: input.use_sudo.unwrap_or(false),
    };
    let mut hosts = state.hosts.lock().await;
    let previous = hosts.iter().find(|item| item.id == host.id).cloned();
    if let Some(existing) = hosts.iter_mut().find(|item| item.id == host.id) {
        *existing = host.clone();
    } else {
        hosts.push(host.clone());
    }
    store::save_hosts(&hosts)?;
    if previous
        .as_ref()
        .is_some_and(|item| host_identity_changed(item, &host))
    {
        secrets::delete_secret(&host.id)?;
    }
    Ok(host)
}

async fn delete_host_inner(state: &AppState, host_id: &str) -> AppResult<()> {
    stop_logs_for_host(state, host_id).await;
    state.sessions.lock().await.remove(host_id);
    let mut hosts = state.hosts.lock().await;
    hosts.retain(|host| host.id != host_id);
    store::save_hosts(&hosts)?;
    secrets::delete_secret(host_id)?;
    Ok(())
}

async fn connect_host_inner(
    state: &AppState,
    host_id: &str,
    password: Option<String>,
    key_passphrase: Option<String>,
    remember_days: Option<u32>,
) -> AppResult<ConnectionInfo> {
    let host = state
        .hosts
        .lock()
        .await
        .iter()
        .find(|item| item.id == host_id)
        .cloned()
        .ok_or_else(|| AppError::msg("Сервер не найден"))?;
    let typed_password = password.filter(|value| !value.is_empty());
    let typed_passphrase = key_passphrase.filter(|value| !value.is_empty());
    let saved = secrets::load_secret(host_id)?;
    let password = typed_password
        .clone()
        .or_else(|| saved.as_ref().and_then(|item| item.0.clone()));
    let key_passphrase = typed_passphrase
        .clone()
        .or_else(|| saved.as_ref().and_then(|item| item.1.clone()));
    if host.auth_method == AuthMethod::Password && password.is_none() {
        return Err(AppError::msg("Введите пароль SSH"));
    }
    let secret = HostSecret {
        host,
        password: password.clone(),
        key_passphrase: key_passphrase.clone(),
    };
    let used_saved_secret =
        typed_password.is_none() && typed_passphrase.is_none() && saved.is_some();
    let info = match docker::probe_connection(&secret).await {
        Ok(info) => info,
        Err(err) => {
            if used_saved_secret && is_auth_failure(&err) {
                let _ = secrets::delete_secret(host_id);
            }
            return Err(err);
        }
    };
    persist_secret_after_connect(host_id, typed_password, typed_passphrase, remember_days)?;
    let _ = audit::append_audit(&secret.host.name, "connect", &secret.host.hostname, "ok");
    state
        .sessions
        .lock()
        .await
        .insert(host_id.to_string(), secret);
    Ok(info)
}

/// Проверяет, что подключение не удалось из-за неверного пароля.
fn is_auth_failure(err: &AppError) -> bool {
    let text = err.to_string().to_lowercase();
    text.contains("permission denied") || text.contains("ssh отклонил вход")
}

/// Проверяет, что изменились данные входа, а не только название сервера.
fn host_identity_changed(previous: &Host, next: &Host) -> bool {
    previous.hostname != next.hostname
        || previous.port != next.port
        || previous.username != next.username
        || previous.auth_method != next.auth_method
        || previous.key_path != next.key_path
        || previous.proxy_jump != next.proxy_jump
        || previous.use_sudo != next.use_sudo
}

/// Сохраняет или удаляет секрет после успешного подключения.
fn persist_secret_after_connect(
    host_id: &str,
    typed_password: Option<String>,
    typed_passphrase: Option<String>,
    remember_days: Option<u32>,
) -> AppResult<()> {
    let user_typed_secret = typed_password.is_some() || typed_passphrase.is_some();
    if !user_typed_secret {
        return Ok(());
    }
    if let Some(days) = remember_days {
        return secrets::save_secret(host_id, typed_password, typed_passphrase, days);
    }
    secrets::delete_secret(host_id)
}

async fn session_secret(state: &AppState, host_id: &str) -> AppResult<HostSecret> {
    state
        .sessions
        .lock()
        .await
        .get(host_id)
        .cloned()
        .ok_or_else(|| AppError::msg("Сначала подключитесь к серверу"))
}

async fn start_log_stream_inner(
    app: AppHandle,
    state: &AppState,
    host_id: String,
    container_id: String,
    tail: u32,
) -> AppResult<()> {
    let secret = session_secret(state, &host_id).await?;
    let remote = docker::follow_logs_command(&secret, &container_id, tail)?;
    let key = stream_key(&host_id, &container_id);
    stop_log_task(state, &key).await;
    let mut child = spawn_ssh(&secret, &remote, true).await?;
    let app_handle = app.clone();
    let host_id_clone = host_id.clone();
    let container_id_clone = container_id.clone();
    let handle = tokio::spawn(async move {
        let result = read_lines(&mut child, |line, is_stderr| {
            if is_stderr && !docker::is_timestamped_log_line(&line) {
                return;
            }
            let payload = LogChunk {
                host_id: host_id_clone.clone(),
                container_id: container_id_clone.clone(),
                stream: if is_stderr {
                    "stderr".into()
                } else {
                    "stdout".into()
                },
                data: format!("{line}\n"),
            };
            let _ = app_handle.emit("container-log", payload);
        })
        .await;
        if result.is_err() {
            let _ = child.kill().await;
            return;
        }
        let _ = child.kill().await;
    });
    state.log_tasks.lock().await.insert(key, handle);
    Ok(())
}

async fn stop_log_task(state: &AppState, key: &str) {
    if let Some(handle) = state.log_tasks.lock().await.remove(key) {
        handle.abort();
    }
}

async fn stop_logs_for_host(state: &AppState, host_id: &str) {
    let prefix = format!("{host_id}::");
    let keys: Vec<String> = state
        .log_tasks
        .lock()
        .await
        .keys()
        .filter(|key| key.starts_with(&prefix))
        .cloned()
        .collect();
    for key in keys {
        stop_log_task(state, &key).await;
    }
}

fn stream_key(host_id: &str, container_id: &str) -> String {
    format!("{host_id}::{container_id}")
}

fn audit_result<T>(host_name: &str, action: &str, target: &str, result: &AppResult<T>) {
    let status = if result.is_ok() { "ok" } else { "error" };
    let _ = audit::append_audit(host_name, action, target, status);
}

async fn list_host_summaries_inner(state: &AppState) -> AppResult<Vec<HostSummary>> {
    let hosts = store::load_hosts()?;
    let sessions = state.sessions.lock().await.clone();
    let mut summaries = Vec::new();
    for host in hosts {
        let Some(secret) = sessions.get(&host.id).cloned() else {
            summaries.push(HostSummary {
                host_id: host.id,
                host_name: host.name,
                connected: false,
                total: 0,
                running: 0,
                exited: 0,
                unhealthy: 0,
            });
            continue;
        };
        match docker::list_containers(&secret).await {
            Ok(containers) => {
                let total = containers.len() as u32;
                let running = containers
                    .iter()
                    .filter(|item| item.state == "running")
                    .count() as u32;
                let exited = containers
                    .iter()
                    .filter(|item| item.state == "exited")
                    .count() as u32;
                let unhealthy = containers
                    .iter()
                    .filter(|item| item.health == "unhealthy")
                    .count() as u32;
                summaries.push(HostSummary {
                    host_id: host.id,
                    host_name: host.name,
                    connected: true,
                    total,
                    running,
                    exited,
                    unhealthy,
                });
            }
            Err(_) => summaries.push(HostSummary {
                host_id: host.id,
                host_name: host.name,
                connected: false,
                total: 0,
                running: 0,
                exited: 0,
                unhealthy: 0,
            }),
        }
    }
    Ok(summaries)
}
