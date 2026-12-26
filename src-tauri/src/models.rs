use serde::{Deserialize, Serialize};

/// Способ входа на SSH-сервер.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum AuthMethod {
    Key,
    Password,
}

/// Сохранённый удалённый сервер без секретов.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Host {
    pub id: String,
    pub name: String,
    pub hostname: String,
    pub port: u16,
    pub username: String,
    pub auth_method: AuthMethod,
    #[serde(default)]
    pub key_path: Option<String>,
    #[serde(default)]
    pub group: Option<String>,
    #[serde(default)]
    pub proxy_jump: Option<String>,
    #[serde(default)]
    pub use_sudo: bool,
}

/// Данные формы создания или изменения сервера.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HostInput {
    pub id: Option<String>,
    pub name: String,
    pub hostname: String,
    pub port: u16,
    pub username: String,
    pub auth_method: AuthMethod,
    pub key_path: Option<String>,
    pub group: Option<String>,
    pub proxy_jump: Option<String>,
    pub use_sudo: Option<bool>,
}

/// Пакет настроек для экспорта и импорта.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingsBundle {
    pub version: u32,
    pub exported_at: String,
    pub hosts: Vec<Host>,
}

/// Краткие сведения о хранилище настроек.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingsInfo {
    pub config_dir: String,
    pub hosts_count: u32,
    pub app_version: String,
}

/// Черновик сервера, прочитанный из ~/.ssh/config.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SshConfigHost {
    pub name: String,
    pub hostname: String,
    pub port: u16,
    pub username: String,
    pub key_path: Option<String>,
    pub proxy_jump: Option<String>,
}

/// Секреты подключения текущей сессии.
#[derive(Debug, Clone)]
pub struct HostSecret {
    pub host: Host,
    pub password: Option<String>,
    pub key_passphrase: Option<String>,
}

/// Контейнер Docker в том виде, в котором его показывает интерфейс.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContainerInfo {
    pub id: String,
    pub short_id: String,
    pub name: String,
    pub image: String,
    pub command: String,
    pub created: String,
    pub status: String,
    pub state: String,
    pub ports: String,
    pub running_for: String,
    pub health: String,
}

/// Результат проверки подключения к Docker на сервере.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionInfo {
    pub host_id: String,
    pub docker_version: String,
    pub hostname: String,
    pub cpu_count: u32,
}

/// Занятое место на одной файловой системе.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiskMount {
    pub filesystem: String,
    pub mount: String,
    pub total_bytes: u64,
    pub used_bytes: u64,
    pub available_bytes: u64,
    pub used_percent: f64,
}

/// Занятое место объектами Docker.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DockerDiskUsage {
    pub images_bytes: u64,
    pub containers_bytes: u64,
    pub volumes_bytes: u64,
    pub build_cache_bytes: u64,
    pub images_reclaimable_bytes: u64,
    pub containers_reclaimable_bytes: u64,
    pub volumes_reclaimable_bytes: u64,
    pub build_cache_reclaimable_bytes: u64,
}

/// Сводка занятого места на сервере.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HostDiskUsage {
    pub root: DiskMount,
    pub docker_root: String,
    pub docker_mount: Option<DiskMount>,
    pub docker: DockerDiskUsage,
}

/// Сводка по одному серверу для общего обзора.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HostSummary {
    pub host_id: String,
    pub host_name: String,
    pub connected: bool,
    pub total: u32,
    pub running: u32,
    pub exited: u32,
    pub unhealthy: u32,
}

/// Результат выполнения команды внутри контейнера.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExecResult {
    pub stdout: String,
    pub stderr: String,
    pub exit_code: i32,
}

/// Снимок логов контейнера, разделённый на stdout и stderr.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogSnapshot {
    pub stdout: String,
    pub stderr: String,
}

/// Текущая нагрузка контейнера из docker stats.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContainerStats {
    pub id: String,
    pub name: String,
    pub cpu_percent: String,
    pub memory_usage: String,
    pub memory_percent: String,
    pub net_io: String,
    pub block_io: String,
    pub pids: String,
}

/// Фрагмент потока логов контейнера.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogChunk {
    pub host_id: String,
    pub container_id: String,
    pub stream: String,
    pub data: String,
}

/// Фрагмент интерактивного терминала.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TerminalChunk {
    pub session_id: String,
    pub data: String,
}

/// Подробности контейнера из docker inspect.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContainerDetails {
    pub id: String,
    pub name: String,
    pub image: String,
    pub state: String,
    pub status: String,
    pub created: String,
    pub started_at: String,
    pub restart_count: i64,
    pub platform: String,
    pub ip_address: String,
    pub mounts: Vec<String>,
    pub env: Vec<String>,
    pub ports: Vec<String>,
    pub health: String,
}

/// Образ Docker.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageInfo {
    pub id: String,
    pub repository: String,
    pub tag: String,
    pub size: String,
    pub created: String,
}

/// Том Docker.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VolumeInfo {
    pub name: String,
    pub driver: String,
    pub mountpoint: String,
    #[serde(default)]
    pub size: String,
}

/// Сеть Docker.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkInfo {
    pub id: String,
    pub name: String,
    pub driver: String,
    pub scope: String,
}

/// Compose-проект на сервере.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ComposeProject {
    pub name: String,
    pub status: String,
    pub config_files: String,
}

/// Запись журнала действий.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditEntry {
    #[serde(default)]
    pub id: String,
    pub at: String,
    pub host_name: String,
    pub action: String,
    pub target: String,
    pub result: String,
}
