export type Theme = 'dark' | 'light'
export type Locale = 'ru' | 'en'

export interface Preferences {
  theme: Theme
  locale: Locale
}

const STORAGE_KEY = 'docker-remote.preferences'
const DEFAULT_PREFERENCES: Preferences = { theme: 'dark', locale: 'ru' }

let currentPreferences: Preferences = { ...DEFAULT_PREFERENCES }

/**
 * Возвращает текущие настройки темы и языка.
 */
export function getPreferences(): Preferences {
  return currentPreferences
}

/**
 * Возвращает текущий язык интерфейса.
 */
export function getLocale(): Locale {
  return currentPreferences.locale
}

/**
 * Возвращает текущую тему интерфейса.
 */
export function getTheme(): Theme {
  return currentPreferences.theme
}

/**
 * Читает сохранённые настройки или возвращает значения по умолчанию.
 */
export function loadPreferences(): Preferences {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_PREFERENCES }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_PREFERENCES }
    return normalizePreferences(JSON.parse(raw) as unknown)
  } catch {
    return { ...DEFAULT_PREFERENCES }
  }
}

/**
 * Сохраняет настройки темы и языка.
 */
export function savePreferences(preferences: Preferences): void {
  currentPreferences = preferences
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
}

/**
 * Применяет тему и язык к документу.
 */
export function applyPreferences(preferences: Preferences): void {
  currentPreferences = preferences
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.dataset.theme = preferences.theme
  root.lang = preferences.locale
  root.style.colorScheme = preferences.theme
  const themeColor = preferences.theme === 'light' ? '#f3f5f7' : '#12171c'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor)
}

/**
 * Проверяет и нормализует сохранённые настройки.
 */
export function normalizePreferences(value: unknown): Preferences {
  if (!value || typeof value !== 'object') return { ...DEFAULT_PREFERENCES }
  const record = value as Record<string, unknown>
  return {
    theme: record.theme === 'light' ? 'light' : 'dark',
    locale: record.locale === 'en' ? 'en' : 'ru',
  }
}
