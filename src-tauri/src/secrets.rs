use crate::error::{AppError, AppResult};
use crate::store::config_dir;
use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

const KEY_LEN: usize = 32;
const NONCE_LEN: usize = 12;
const MIN_REMEMBER_DAYS: u32 = 1;
const MAX_REMEMBER_DAYS: u32 = 90;
const SECONDS_IN_DAY: i64 = 86_400;

/// Расшифрованный секрет сервера со сроком действия.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SavedSecret {
    password: Option<String>,
    key_passphrase: Option<String>,
    expires_at: i64,
}

/// Зашифрованная запись на диске.
#[derive(Debug, Clone, Serialize, Deserialize)]
struct EncryptedRecord {
    nonce: String,
    data: String,
}

/// Файл сохранённых секретов.
#[derive(Debug, Default, Serialize, Deserialize)]
struct SecretFile {
    items: HashMap<String, EncryptedRecord>,
}

/// Возвращает путь к файлу секретов.
fn secrets_path() -> AppResult<PathBuf> {
    Ok(config_dir()?.join("secrets.json"))
}

/// Возвращает путь к локальному ключу шифрования.
fn key_path() -> AppResult<PathBuf> {
    Ok(config_dir()?.join("secret.key"))
}

/// Проверяет, что срок хранения задан в допустимых днях.
pub fn validate_remember_days(days: u32) -> AppResult<u32> {
    if (MIN_REMEMBER_DAYS..=MAX_REMEMBER_DAYS).contains(&days) {
        return Ok(days);
    }
    Err(AppError::msg(
        "Срок сохранения пароля должен быть от 1 до 90 дней",
    ))
}

/// Сохраняет пароль или пароль ключа на указанное число дней.
pub fn save_secret(
    host_id: &str,
    password: Option<String>,
    key_passphrase: Option<String>,
    days: u32,
) -> AppResult<()> {
    let days = validate_remember_days(days)?;
    let secret = SavedSecret {
        password: password.filter(|value| !value.is_empty()),
        key_passphrase: key_passphrase.filter(|value| !value.is_empty()),
        expires_at: now_secs() + i64::from(days) * SECONDS_IN_DAY,
    };
    if secret.password.is_none() && secret.key_passphrase.is_none() {
        return delete_secret(host_id);
    }
    let mut file = load_file()?;
    file.items
        .insert(host_id.to_string(), encrypt_secret(&secret)?);
    write_file(&file)
}

/// Возвращает действующий секрет сервера или ничего, если срок истёк.
pub fn load_secret(host_id: &str) -> AppResult<Option<(Option<String>, Option<String>)>> {
    let mut file = load_file()?;
    let Some(record) = file.items.get(host_id).cloned() else {
        return Ok(None);
    };
    let secret = decrypt_secret(&record)?;
    if secret.expires_at <= now_secs() {
        file.items.remove(host_id);
        write_file(&file)?;
        return Ok(None);
    }
    Ok(Some((secret.password, secret.key_passphrase)))
}

/// Проверяет, есть ли действующий сохранённый секрет.
pub fn has_secret(host_id: &str) -> AppResult<bool> {
    Ok(load_secret(host_id)?.is_some())
}

/// Удаляет сохранённый секрет сервера.
pub fn delete_secret(host_id: &str) -> AppResult<()> {
    let mut file = load_file()?;
    if file.items.remove(host_id).is_some() {
        write_file(&file)?;
    }
    Ok(())
}

/// Читает файл секретов с диска.
fn load_file() -> AppResult<SecretFile> {
    let path = secrets_path()?;
    if !path.exists() {
        return Ok(SecretFile::default());
    }
    let raw = fs::read_to_string(path)?;
    if raw.trim().is_empty() {
        return Ok(SecretFile::default());
    }
    Ok(serde_json::from_str(&raw)?)
}

/// Записывает файл секретов и ограничивает доступ владельцем.
fn write_file(file: &SecretFile) -> AppResult<()> {
    let dir = config_dir()?;
    fs::create_dir_all(&dir)?;
    let path = secrets_path()?;
    fs::write(&path, serde_json::to_string_pretty(file)?)?;
    restrict_owner_only(&path)?;
    Ok(())
}

/// Шифрует секрет локальным ключом.
fn encrypt_secret(secret: &SavedSecret) -> AppResult<EncryptedRecord> {
    let cipher = cipher()?;
    let mut nonce_bytes = [0u8; NONCE_LEN];
    rand::thread_rng().fill_bytes(&mut nonce_bytes);
    let nonce = Nonce::from_slice(&nonce_bytes);
    let plaintext = serde_json::to_vec(secret)?;
    let ciphertext = cipher
        .encrypt(nonce, plaintext.as_ref())
        .map_err(|_| AppError::msg("Не удалось сохранить пароль"))?;
    Ok(EncryptedRecord {
        nonce: STANDARD.encode(nonce_bytes),
        data: STANDARD.encode(ciphertext),
    })
}

/// Расшифровывает секрет локальным ключом.
fn decrypt_secret(record: &EncryptedRecord) -> AppResult<SavedSecret> {
    let cipher = cipher()?;
    let nonce_bytes = STANDARD
        .decode(&record.nonce)
        .map_err(|_| AppError::msg("Не удалось прочитать сохранённый пароль"))?;
    if nonce_bytes.len() != NONCE_LEN {
        return Err(AppError::msg("Не удалось прочитать сохранённый пароль"));
    }
    let ciphertext = STANDARD
        .decode(&record.data)
        .map_err(|_| AppError::msg("Не удалось прочитать сохранённый пароль"))?;
    let plaintext = cipher
        .decrypt(Nonce::from_slice(&nonce_bytes), ciphertext.as_ref())
        .map_err(|_| AppError::msg("Не удалось прочитать сохранённый пароль"))?;
    Ok(serde_json::from_slice(&plaintext)?)
}

/// Создаёт или читает ключ шифрования.
fn cipher() -> AppResult<Aes256Gcm> {
    let key = load_or_create_key()?;
    Aes256Gcm::new_from_slice(&key)
        .map_err(|_| AppError::msg("Не удалось подготовить хранилище паролей"))
}

/// Возвращает локальный ключ, создавая его при первом запуске.
fn load_or_create_key() -> AppResult<[u8; KEY_LEN]> {
    let dir = config_dir()?;
    fs::create_dir_all(&dir)?;
    let path = key_path()?;
    if path.exists() {
        let raw = fs::read(&path)?;
        if raw.len() == KEY_LEN {
            let mut key = [0u8; KEY_LEN];
            key.copy_from_slice(&raw);
            return Ok(key);
        }
    }
    let mut key = [0u8; KEY_LEN];
    rand::thread_rng().fill_bytes(&mut key);
    fs::write(&path, key)?;
    restrict_owner_only(&path)?;
    Ok(key)
}

/// Оставляет доступ к файлу только текущему пользователю.
fn restrict_owner_only(path: &PathBuf) -> AppResult<()> {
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

/// Возвращает текущее время в секундах Unix.
fn now_secs() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|value| value.as_secs() as i64)
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_invalid_remember_days() {
        assert!(validate_remember_days(0).is_err());
        assert!(validate_remember_days(91).is_err());
        assert_eq!(validate_remember_days(7).unwrap(), 7);
    }
}
