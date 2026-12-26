import { getVersion } from '@tauri-apps/api/app'

/** Версия приложения из package.json, доступная без Tauri. */
export const APP_VERSION = __APP_VERSION__

/**
 * Возвращает версию приложения: из Tauri в окне программы, иначе из сборки.
 */
export async function getAppVersion(): Promise<string> {
  if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) return APP_VERSION
  try {
    const version = await getVersion()
    return typeof version === 'string' && version.trim() ? version.trim() : APP_VERSION
  } catch {
    return APP_VERSION
  }
}
