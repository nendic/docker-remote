import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { t, type MessageKey } from './i18n'
import {
  applyPreferences,
  loadPreferences,
  savePreferences,
  type Locale,
  type Preferences,
  type Theme,
} from './preferences'

interface PreferencesContextValue {
  theme: Theme
  locale: Locale
  t: (key: MessageKey, vars?: Record<string, string | number>) => string
  setTheme: (theme: Theme) => void
  setLocale: (locale: Locale) => void
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null)

interface PreferencesProviderProps {
  children: ReactNode
}

/**
 * Хранит тему и язык и обновляет интерфейс при их смене.
 */
export function PreferencesProvider({ children }: PreferencesProviderProps) {
  const [preferences, setPreferences] = useState<Preferences>(() => {
    const loaded = loadPreferences()
    applyPreferences(loaded)
    return loaded
  })

  const value = useMemo<PreferencesContextValue>(() => {
    function update(next: Preferences) {
      savePreferences(next)
      applyPreferences(next)
      setPreferences(next)
    }
    return {
      theme: preferences.theme,
      locale: preferences.locale,
      t: (key, vars) => t(key, vars, preferences.locale),
      setTheme: (theme) => update({ ...preferences, theme }),
      setLocale: (locale) => update({ ...preferences, locale }),
    }
  }, [preferences])

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

/**
 * Даёт доступ к теме, языку и переводам.
 */
export function useI18n(): PreferencesContextValue {
  const value = useContext(PreferencesContext)
  if (!value) throw new Error('PreferencesProvider is missing')
  return value
}
