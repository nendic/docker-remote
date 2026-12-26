#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    if wants_version() {
        println!("Docker Remote {}", env!("CARGO_PKG_VERSION"));
        return;
    }
    if docker_remote_lib::maybe_run_askpass() {
        return;
    }
    docker_remote_lib::run()
}

/// Проверяет, что процесс запущен только для вывода версии.
fn wants_version() -> bool {
    std::env::args()
        .skip(1)
        .any(|arg| arg == "--version" || arg == "-V")
}
