import { t } from './i18n'
import type { ContainerStats, Host } from './types'

export const REFRESH_INTERVAL_MS = 5000
export const DISK_REFRESH_INTERVAL_MS = 30000

/**
 * Строит карту статистики по id, имени и короткому id контейнера.
 */
export function mapStats(items: ContainerStats[]): Record<string, ContainerStats> {
  const next: Record<string, ContainerStats> = {}
  for (const item of items) {
    next[item.id] = item
    next[item.name] = item
    if (item.id.length > 12) next[item.id.slice(0, 12)] = item
  }
  return next
}

/**
 * Возвращает копию сервера с пустым id и уникальным именем.
 */
export function buildCopiedHost(host: Host, hosts: Host[]): Host {
  return {
    ...host,
    id: '',
    name: buildCopiedHostName(host.name, hosts),
  }
}

/**
 * Открывает диалог секрета только если SSH реально просит пароль.
 */
export function shouldAskSecret(host: Host, message: string): boolean {
  const text = message.toLowerCase()
  if (text.includes('sudo')) return false
  if (text.includes('введите пароль')) return true
  if (text.includes('ssh отклонил вход')) return true
  if (text.includes('permission denied') && !text.includes('docker')) return true
  return host.authMethod === 'password' && text.includes('введите пароль')
}

/**
 * Определяет, что ошибка связана с SSH-сессией.
 */
export function isConnectionError(message: string): boolean {
  const text = message.toLowerCase()
  return (
    text.includes('сначала подключитесь') ||
    text.includes('ssh') ||
    text.includes('время ожидания') ||
    text.includes('сервер недоступен')
  )
}

function buildCopiedHostName(name: string, hosts: Host[]): string {
  const suffix = t('copySuffix')
  const base = `${name} (${suffix})`
  if (!hosts.some((host) => host.name === base)) return base
  let index = 2
  while (hosts.some((host) => host.name === `${name} (${suffix} ${index})`)) index += 1
  return `${name} (${suffix} ${index})`
}
