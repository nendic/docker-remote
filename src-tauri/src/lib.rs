mod audit;
mod commands;
mod disk;
mod docker;
mod error;
mod models;
mod resources;
mod secrets;
mod ssh;
mod ssh_config;
mod store;
mod terminal;
mod validate;

use commands::AppState;
use std::sync::Arc;

/// Обрабатывает запуск процесса в режиме SSH_ASKPASS.
pub fn maybe_run_askpass() -> bool {
    ssh::maybe_run_askpass()
}

/// Запускает графическое приложение.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let state = AppState::load().unwrap_or_else(|_| AppState {
        hosts: tokio::sync::Mutex::new(Vec::new()),
        sessions: tokio::sync::Mutex::new(std::collections::HashMap::new()),
        log_tasks: tokio::sync::Mutex::new(std::collections::HashMap::new()),
        terminals: tokio::sync::Mutex::new(std::collections::HashMap::new()),
    });
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(Arc::new(state))
        .invoke_handler(tauri::generate_handler![
            commands::list_hosts,
            commands::save_host,
            commands::delete_host,
            commands::connect_host,
            commands::disconnect_host,
            commands::list_containers,
            commands::host_cpu_count,
            commands::host_disk_usage,
            commands::list_stats,
            commands::fetch_logs,
            commands::export_logs,
            commands::start_log_stream,
            commands::stop_log_stream,
            commands::exec_command,
            commands::container_action,
            commands::inspect_container,
            commands::forget_secret,
            commands::has_saved_secret,
            commands::import_ssh_config,
            commands::list_audit,
            commands::list_host_summaries,
            commands::list_images,
            commands::pull_image,
            commands::remove_image,
            commands::list_volumes,
            commands::remove_volume,
            commands::list_networks,
            commands::list_compose,
            commands::compose_action,
            commands::compose_logs,
            commands::start_terminal,
            commands::start_host_terminal,
            commands::write_terminal,
            commands::resize_terminal,
            commands::stop_terminal,
            commands::settings_info,
            commands::export_settings,
            commands::import_settings
        ])
        .run(tauri::generate_context!())
        .expect("не удалось запустить приложение");
}
