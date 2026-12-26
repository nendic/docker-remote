use crate::error::AppResult;
use crate::models::AuditEntry;
use crate::store::config_dir;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::time::{SystemTime, UNIX_EPOCH};
use uuid::Uuid;

const MAX_AUDIT_LINES: usize = 500;

/// Добавляет запись в журнал действий.
pub fn append_audit(host_name: &str, action: &str, target: &str, result: &str) -> AppResult<()> {
    let dir = config_dir()?;
    fs::create_dir_all(&dir)?;
    let path = dir.join("audit.jsonl");
    let entry = AuditEntry {
        id: Uuid::new_v4().to_string(),
        at: now_stamp(),
        host_name: host_name.to_string(),
        action: action.to_string(),
        target: target.to_string(),
        result: result.to_string(),
    };
    let mut file = OpenOptions::new().create(true).append(true).open(&path)?;
    writeln!(file, "{}", serde_json::to_string(&entry)?)?;
    crate::store::restrict_file_permissions(&path)?;
    Ok(())
}

/// Возвращает последние записи журнала.
pub fn list_audit() -> AppResult<Vec<AuditEntry>> {
    let path = config_dir()?.join("audit.jsonl");
    if !path.exists() {
        return Ok(Vec::new());
    }
    let raw = fs::read_to_string(path)?;
    let mut entries = Vec::new();
    for (line_index, line) in raw.lines().enumerate() {
        if line.trim().is_empty() {
            continue;
        }
        if let Ok(mut entry) = serde_json::from_str::<AuditEntry>(line) {
            if entry.id.is_empty() {
                entry.id = format!("legacy-{line_index}");
            }
            entries.push(entry);
        }
    }
    if entries.len() > MAX_AUDIT_LINES {
        entries = entries.split_off(entries.len() - MAX_AUDIT_LINES);
    }
    entries.reverse();
    Ok(entries)
}

fn now_stamp() -> String {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|value| value.as_secs())
        .unwrap_or(0);
    format!("{secs}")
}
