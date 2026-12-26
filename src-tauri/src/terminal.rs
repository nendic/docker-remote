use crate::docker;
use crate::error::{AppError, AppResult};
use crate::models::{HostSecret, TerminalChunk};
use crate::ssh::{apply_ssh_auth, sanitize_ssh_command_env, ssh_args, ssh_login_args};
use portable_pty::{native_pty_system, CommandBuilder, MasterPty, PtySize};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter};
use tokio::sync::Mutex as AsyncMutex;
use uuid::Uuid;

/// Живая терминальная сессия.
pub struct TerminalSession {
    writer: Mutex<Box<dyn Write + Send>>,
    master: Mutex<Box<dyn MasterPty + Send>>,
    child: Mutex<Box<dyn portable_pty::Child + Send + Sync>>,
}

/// Хранилище терминальных сессий.
pub type TerminalMap = AsyncMutex<HashMap<String, Arc<TerminalSession>>>;

/// Запускает интерактивную оболочку внутри контейнера.
pub async fn start_terminal(
    app: AppHandle,
    terminals: &TerminalMap,
    secret: &HostSecret,
    container_id: &str,
) -> AppResult<String> {
    let remote = docker::terminal_command(secret, container_id)?;
    start_session(app, terminals, secret, ssh_args(secret, &remote, true, false)?).await
}

/// Запускает интерактивную оболочку на самом сервере.
pub async fn start_host_terminal(
    app: AppHandle,
    terminals: &TerminalMap,
    secret: &HostSecret,
) -> AppResult<String> {
    start_session(app, terminals, secret, ssh_login_args(secret)?).await
}

async fn start_session(
    app: AppHandle,
    terminals: &TerminalMap,
    secret: &HostSecret,
    args: Vec<String>,
) -> AppResult<String> {
    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows: 32,
            cols: 120,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|err| AppError::msg(format!("Не удалось открыть терминал: {err}")))?;
    let mut command = CommandBuilder::new("ssh");
    apply_pty_auth(&mut command, secret)?;
    for arg in args {
        command.arg(arg);
    }
    sanitize_pty_env(&mut command);
    let child = pair
        .slave
        .spawn_command(command)
        .map_err(|err| AppError::msg(format!("Не удалось запустить SSH-терминал: {err}")))?;
    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|err| AppError::msg(format!("Не удалось читать терминал: {err}")))?;
    let writer = pair
        .master
        .take_writer()
        .map_err(|err| AppError::msg(format!("Не удалось писать в терминал: {err}")))?;
    let session_id = Uuid::new_v4().to_string();
    let session = Arc::new(TerminalSession {
        writer: Mutex::new(writer),
        master: Mutex::new(pair.master),
        child: Mutex::new(child),
    });
    terminals.lock().await.insert(session_id.clone(), session);
    let session_id_clone = session_id.clone();
    std::thread::spawn(move || {
        let mut buffer = [0u8; 4096];
        loop {
            match reader.read(&mut buffer) {
                Ok(0) => break,
                Ok(size) => {
                    let payload = TerminalChunk {
                        session_id: session_id_clone.clone(),
                        data: String::from_utf8_lossy(&buffer[..size]).to_string(),
                    };
                    let _ = app.emit("terminal-data", payload);
                }
                Err(_) => break,
            }
        }
    });
    Ok(session_id)
}

/// Отправляет ввод в терминал.
pub async fn write_terminal(
    terminals: &TerminalMap,
    session_id: &str,
    data: &str,
) -> AppResult<()> {
    let session = get_session(terminals, session_id).await?;
    let mut writer = session
        .writer
        .lock()
        .map_err(|_| AppError::msg("Терминал занят"))?;
    writer
        .write_all(data.as_bytes())
        .map_err(|err| AppError::msg(format!("Не удалось отправить ввод: {err}")))?;
    writer
        .flush()
        .map_err(|err| AppError::msg(format!("Не удалось отправить ввод: {err}")))?;
    Ok(())
}

/// Меняет размер терминала.
pub async fn resize_terminal(
    terminals: &TerminalMap,
    session_id: &str,
    cols: u16,
    rows: u16,
) -> AppResult<()> {
    let session = get_session(terminals, session_id).await?;
    let master = session
        .master
        .lock()
        .map_err(|_| AppError::msg("Терминал занят"))?;
    master
        .resize(PtySize {
            rows: rows.max(8),
            cols: cols.max(20),
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|err| AppError::msg(format!("Не удалось изменить размер терминала: {err}")))?;
    Ok(())
}

/// Закрывает терминальную сессию.
pub async fn stop_terminal(terminals: &TerminalMap, session_id: &str) -> AppResult<()> {
    if let Some(session) = terminals.lock().await.remove(session_id) {
        if let Ok(mut child) = session.child.lock() {
            let _ = child.kill();
        }
    }
    Ok(())
}

async fn get_session(terminals: &TerminalMap, session_id: &str) -> AppResult<Arc<TerminalSession>> {
    terminals
        .lock()
        .await
        .get(session_id)
        .cloned()
        .ok_or_else(|| AppError::msg("Терминальная сессия не найдена"))
}

fn apply_pty_auth(command: &mut CommandBuilder, secret: &HostSecret) -> AppResult<()> {
    let mut probe = tokio::process::Command::new("ssh");
    apply_ssh_auth(&mut probe, secret)?;
    for arg in probe.as_std().get_args() {
        command.arg(arg);
    }
    for (key, value) in probe.as_std().get_envs() {
        if let Some(value) = value {
            command.env(key, value);
        }
    }
    Ok(())
}

fn sanitize_pty_env(command: &mut CommandBuilder) {
    let mut probe = tokio::process::Command::new("ssh");
    sanitize_ssh_command_env(&mut probe);
    command.env_remove("LD_LIBRARY_PATH");
    command.env_remove("LIBRARY_PATH");
    command.env_remove("CPATH");
    command.env_remove("C_INCLUDE_PATH");
}
