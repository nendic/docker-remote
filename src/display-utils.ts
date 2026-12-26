import { t } from './i18n'
import { dateLocale } from './i18n'
import { pluralRu } from './plural'
import { getLocale, type Locale } from './preferences'
import type { MessageKey } from './i18n-messages'

const STATE_KEYS: Record<string, MessageKey> = {
  running: 'stateRunning',
  exited: 'stateStopped',
  paused: 'statePaused',
  restarting: 'stateRestarting',
  created: 'stateCreated',
  dead: 'stateDead',
  removing: 'stateRemoving',
}

const HEALTH_KEYS: Record<string, MessageKey> = {
  healthy: 'healthOk',
  unhealthy: 'healthProblem',
  starting: 'healthStarting',
  'health: starting': 'healthStarting',
}

const DURATION_UNITS: Array<{ pattern: RegExp; one: MessageKey; few: MessageKey; many: MessageKey }> = [
  { pattern: /^(\d+)\s+seconds?$/i, one: 'secondOne', few: 'secondFew', many: 'secondMany' },
  { pattern: /^(\d+)\s+minutes?$/i, one: 'minuteOne', few: 'minuteFew', many: 'minuteMany' },
  { pattern: /^(\d+)\s+hours?$/i, one: 'hourOne', few: 'hourFew', many: 'hourMany' },
  { pattern: /^(\d+)\s+days?$/i, one: 'dayOne', few: 'dayFew', many: 'dayMany' },
  { pattern: /^(\d+)\s+weeks?$/i, one: 'weekOne', few: 'weekFew', many: 'weekMany' },
  { pattern: /^(\d+)\s+months?$/i, one: 'monthOne', few: 'monthFew', many: 'monthMany' },
]

/**
 * Переводит статус Docker в короткую подпись текущего языка.
 */
export function formatDockerStatus(status: string, locale: Locale = getLocale()): string {
  const value = status.trim()
  if (!value) return '—'
  const running = value.match(/^Up\s+(.+?)(?:\s+\((healthy|unhealthy|health: starting)\))?$/i)
  if (running) {
    const health = running[2] ? ` · ${formatHealth(running[2], locale)}` : ''
    return `${t('runningFor', { duration: formatDockerDuration(running[1] ?? '', locale) }, locale)}${health}`
  }
  const stopped = value.match(/^Exited\s+\((\d+)\)\s+(.+)\s+ago$/i)
  if (stopped) {
    return t(
      'stoppedAgo',
      { code: stopped[1] ?? '', duration: formatDockerDuration(stopped[2] ?? '', locale) },
      locale,
    )
  }
  if (/^paused$/i.test(value)) return t('statusPaused', undefined, locale)
  if (/^created$/i.test(value)) return t('statusCreated', undefined, locale)
  if (/^restarting/i.test(value)) return t('statusRestarting', undefined, locale)
  return value
}

/**
 * Переводит аптайм Docker в подпись текущего языка.
 */
export function formatRunningFor(value: string, locale: Locale = getLocale()): string {
  const trimmed = value.trim()
  if (!trimmed) return '—'
  return formatDockerDuration(trimmed.replace(/\s+ago$/i, ''), locale)
}

/**
 * Переводит состояние контейнера для карточки.
 */
export function formatContainerState(state: string, locale: Locale = getLocale()): string {
  const value = state.trim().toLowerCase()
  if (!value) return '—'
  const key = STATE_KEYS[value]
  return key ? t(key, undefined, locale) : state
}

/**
 * Переводит результат healthcheck.
 */
export function formatHealth(health: string, locale: Locale = getLocale()): string {
  const value = health.trim().toLowerCase()
  if (!value) return '—'
  const key = HEALTH_KEYS[value]
  return key ? t(key, undefined, locale) : health
}

/**
 * Показывает дату создания без сырого ISO-формата.
 */
export function formatCreated(value: string, locale: Locale = getLocale()): string {
  const trimmed = value.trim()
  if (!trimmed) return '—'
  if (!/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) return trimmed
  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) return trimmed
  return date.toLocaleString(dateLocale(locale))
}

function formatDockerDuration(value: string, locale: Locale): string {
  const trimmed = value.trim()
  if (/^less than a second$/i.test(trimmed)) return t('lessThanSecond', undefined, locale)
  if (/^about a minute$/i.test(trimmed)) return t('aboutMinute', undefined, locale)
  if (/^about an hour$/i.test(trimmed)) return t('aboutHour', undefined, locale)
  for (const unit of DURATION_UNITS) {
    const match = trimmed.match(unit.pattern)
    if (!match) continue
    const count = Number(match[1])
    if (locale === 'en') return `${count} ${t(count === 1 ? unit.one : unit.many, undefined, locale)}`
    return pluralRu(count, t(unit.one, undefined, locale), t(unit.few, undefined, locale), t(unit.many, undefined, locale))
  }
  return trimmed
}
