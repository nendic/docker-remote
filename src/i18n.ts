import { enMessages, ruMessages, type MessageKey } from './i18n-messages'
import { getLocale, type Locale } from './preferences'
import { pluralRu } from './plural'
import type { WorkspaceView } from './types'

export type { Locale, MessageKey }

const catalogs = {
  ru: ruMessages,
  en: enMessages,
} as const

/**
 * Возвращает перевод строки для текущего или указанного языка.
 */
export function t(key: MessageKey, vars?: Record<string, string | number>, locale: Locale = getLocale()): string {
  const template = catalogs[locale][key] ?? ruMessages[key]
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`))
}

/**
 * Возвращает число со склонением по правилам текущего языка.
 */
export function pluralCount(
  count: number,
  forms: { one: MessageKey; few: MessageKey; many: MessageKey },
  locale: Locale = getLocale(),
): string {
  if (locale === 'en') {
    const word = count === 1 ? t(forms.one, undefined, locale) : t(forms.many, undefined, locale)
    return `${count} ${word}`
  }
  return pluralRu(count, t(forms.one, undefined, locale), t(forms.few, undefined, locale), t(forms.many, undefined, locale))
}

/**
 * Возвращает подпись раздела приложения.
 */
export function viewLabel(view: WorkspaceView, locale: Locale = getLocale()): string {
  if (view === 'containers') return t('containers', undefined, locale)
  if (view === 'images') return t('images', undefined, locale)
  if (view === 'volumes') return t('volumes', undefined, locale)
  if (view === 'networks') return t('networks', undefined, locale)
  if (view === 'compose') return t('compose', undefined, locale)
  if (view === 'resources') return t('load', undefined, locale)
  if (view === 'summary') return t('summary', undefined, locale)
  if (view === 'journal') return t('journal', undefined, locale)
  if (view === 'shell') return t('shell', undefined, locale)
  return t('settings', undefined, locale)
}

/**
 * Возвращает подпись действия из журнала.
 */
export function auditActionLabel(action: string, locale: Locale = getLocale()): string {
  if (action === 'connect') return t('auditConnect', undefined, locale)
  if (action === 'start') return t('auditStart', undefined, locale)
  if (action === 'stop') return t('auditStop', undefined, locale)
  if (action === 'restart') return t('auditRestart', undefined, locale)
  if (action === 'pause') return t('auditPause', undefined, locale)
  if (action === 'unpause') return t('auditUnpause', undefined, locale)
  if (action === 'remove') return t('auditRemove', undefined, locale)
  if (action === 'exec') return t('auditExec', undefined, locale)
  if (action === 'pull') return t('auditPull', undefined, locale)
  if (action === 'rmi') return t('auditRmi', undefined, locale)
  if (action === 'volume-rm') return t('auditVolumeRm', undefined, locale)
  if (action === 'compose-up') return t('auditComposeUp', undefined, locale)
  if (action === 'compose-down') return t('auditComposeDown', undefined, locale)
  if (action === 'compose-stop') return t('auditComposeStop', undefined, locale)
  if (action === 'compose-restart') return t('auditComposeRestart', undefined, locale)
  if (action === 'terminal') return t('auditTerminal', undefined, locale)
  if (action === 'host-terminal') return t('auditHostTerminal', undefined, locale)
  return action
}

/**
 * Возвращает подпись результата журнала.
 */
export function auditResultLabel(result: string, locale: Locale = getLocale()): string {
  if (result === 'ok') return t('journalOk', undefined, locale)
  if (result === 'error') return t('journalError', undefined, locale)
  return result
}

/**
 * Возвращает код локали для дат.
 */
export function dateLocale(locale: Locale = getLocale()): string {
  return locale === 'en' ? 'en-GB' : 'ru-RU'
}
