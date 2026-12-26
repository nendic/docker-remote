import { t } from './i18n'
import type { ContainerInfo, ContainerStats } from './types'

const BYTE_UNITS: Record<string, number> = {
  B: 1,
  KB: 1000,
  kB: 1000,
  KIB: 1024,
  KiB: 1024,
  MB: 1000 ** 2,
  MIB: 1024 ** 2,
  MiB: 1024 ** 2,
  GB: 1000 ** 3,
  GIB: 1024 ** 3,
  GiB: 1024 ** 3,
  TB: 1000 ** 4,
  TIB: 1024 ** 4,
  TiB: 1024 ** 4,
}

export interface DashboardMetrics {
  cpu: number
  memoryPercent: number
  memoryUsed: number
  memoryLimit: number
  netRx: number
  netTx: number
  sampled: number
}

export function findContainerStats(
  statsById: Record<string, ContainerStats>,
  container: ContainerInfo,
): ContainerStats | undefined {
  return statsById[container.id] ?? statsById[container.shortId] ?? statsById[container.name]
}

export function aggregateDashboardStats(
  containers: ContainerInfo[],
  statsById: Record<string, ContainerStats>,
): DashboardMetrics {
  const samples = containers
    .map((container) => findContainerStats(statsById, container))
    .filter((item): item is ContainerStats => Boolean(item))
  if (samples.length === 0) {
    return { cpu: 0, memoryPercent: 0, memoryUsed: 0, memoryLimit: 0, netRx: 0, netTx: 0, sampled: 0 }
  }
  const cpu = samples.reduce((sum, item) => sum + parsePercent(item.cpuPercent), 0)
  const memoryPercent = samples.reduce((sum, item) => sum + parsePercent(item.memoryPercent), 0) / samples.length
  const memory = samples.reduce(
    (acc, item) => {
      const pair = parseSizePair(item.memoryUsage)
      if (!pair) return acc
      return {
        used: acc.used + pair.left,
        limit: Math.max(acc.limit, pair.right),
      }
    },
    { used: 0, limit: 0 },
  )
  const network = samples.reduce(
    (acc, item) => {
      const pair = parseSizePair(item.netIo)
      if (!pair) return acc
      return { rx: acc.rx + pair.left, tx: acc.tx + pair.right }
    },
    { rx: 0, tx: 0 },
  )
  return {
    cpu,
    memoryPercent,
    memoryUsed: memory.used,
    memoryLimit: memory.limit,
    netRx: network.rx,
    netTx: network.tx,
    sampled: samples.length,
  }
}

export function parsePercent(value: string): number {
  const parsed = Number.parseFloat(value.replace('%', '').replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : 0
}

export function parseSizePair(value: string): { left: number; right: number } | null {
  const [leftRaw, rightRaw] = value.split('/').map((part) => part.trim())
  if (!leftRaw || !rightRaw) return null
  const left = parseSize(leftRaw)
  const right = parseSize(rightRaw)
  if (left === null || right === null) return null
  return { left, right }
}

export function parseSize(value: string): number | null {
  const match = value.trim().match(/^([\d.]+)\s*([A-Za-z]+)$/)
  if (!match) return null
  const amount = Number.parseFloat(match[1] ?? '')
  const unit = match[2] ?? ''
  const multiplier = BYTE_UNITS[unit] ?? BYTE_UNITS[unit.toUpperCase()]
  if (!Number.isFinite(amount) || !multiplier) return null
  return amount * multiplier
}

/**
 * Показывает только занятую память контейнера, без лимита сервера.
 */
export function formatMemoryUsed(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return '—'
  const pair = parseSizePair(trimmed)
  if (!pair) return trimmed
  return formatBytes(pair.left)
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = [
    { label: 'GiB', size: 1024 ** 3 },
    { label: 'MiB', size: 1024 ** 2 },
    { label: 'KiB', size: 1024 },
  ]
  const unit = units.find((item) => bytes >= item.size)
  if (!unit) return `${Math.round(bytes)} B`
  const value = bytes / unit.size
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${unit.label}`
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`
}

/**
 * Показывает сумму CPU контейнеров относительно всех ядер сервера.
 */
export function formatHostCpu(cpu: number, cpuCount = 0): string {
  if (!Number.isFinite(cpuCount) || cpuCount <= 0) return formatPercent(cpu)
  return t('cpuOf', { cpu: formatPercent(cpu), total: formatPercent(cpuCount * 100) })
}

/**
 * Показывает загрузку CPU как долю всех ядер сервера.
 */
export function formatHostCpuShare(cpu: number, cpuCount = 0): string {
  if (!Number.isFinite(cpuCount) || cpuCount <= 0) return formatPercent(cpu)
  return formatPercent(cpu / cpuCount)
}

/**
 * Возвращает заполнение шкалы CPU относительно мощности сервера.
 */
export function hostCpuMeter(cpu: number, cpuCount = 0): number {
  const capacity = cpuCount > 0 ? cpuCount * 100 : 100
  if (!Number.isFinite(cpu) || capacity <= 0) return 0
  return Math.min((cpu / capacity) * 100, 100)
}

/**
 * Форматирует скорость передачи данных.
 */
export function formatRate(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '0 B/s'
  return `${formatBytes(bytesPerSec)}/s`
}

export function splitPorts(ports: string): string[] {
  return ports
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function isUnhealthy(container: ContainerInfo): boolean {
  return container.health.toLowerCase() === 'unhealthy'
}
