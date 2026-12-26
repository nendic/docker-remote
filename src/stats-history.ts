import { t } from './i18n'
import { findContainerStats, parsePercent, parseSizePair } from './stats-utils'
import type { ContainerInfo, ContainerStats } from './types'

export type StatsWindow = '5m' | '15m' | '1h'

export interface StatsPoint {
  at: number
  cpu: number
  memoryUsed: number
  memoryLimit: number
  memoryPercent: number
  netRx: number
  netTx: number
  blockRead: number
  blockWrite: number
}

export interface ContainerHistory {
  id: string
  name: string
  points: StatsPoint[]
}

export interface HostHistory {
  containers: Record<string, ContainerHistory>
  hostPoints: StatsPoint[]
}

export interface RatePoint {
  at: number
  rxPerSec: number
  txPerSec: number
}

export interface ResourceInsight {
  id: string
  kind: 'cpu' | 'memory' | 'spike' | 'limit'
  containerId: string
  name: string
  title: string
  detail: string
  severity: 'info' | 'warn' | 'danger'
}

export interface ResourceAnalysis {
  topCpu: Array<{ containerId: string; name: string; cpu: number }>
  topMemory: Array<{ containerId: string; name: string; memoryUsed: number; memoryPercent: number }>
  insights: ResourceInsight[]
  hostPoints: StatsPoint[]
  netRates: RatePoint[]
}

const MAX_POINTS = 2000
const WINDOW_MS: Record<StatsWindow, number> = {
  '5m': 5 * 60 * 1000,
  '15m': 15 * 60 * 1000,
  '1h': 60 * 60 * 1000,
}

/**
 * Добавляет текущий снимок docker stats в историю сервера.
 */
export function appendHostHistory(
  history: HostHistory | undefined,
  stats: ContainerStats[],
  at = Date.now(),
): HostHistory {
  const next: HostHistory = {
    containers: { ...(history?.containers ?? {}) },
    hostPoints: [...(history?.hostPoints ?? [])],
  }
  let cpu = 0
  let memoryUsed = 0
  let memoryLimit = 0
  let netRx = 0
  let netTx = 0
  let blockRead = 0
  let blockWrite = 0
  for (const item of stats) {
    const point = toStatsPoint(item, at)
    const previous = next.containers[item.id] ?? next.containers[item.name]
    const containerHistory: ContainerHistory = {
      id: item.id,
      name: item.name,
      points: capPoints([...(previous?.points ?? []), point], at),
    }
    next.containers[item.id] = containerHistory
    if (item.name) next.containers[item.name] = containerHistory
    cpu += point.cpu
    memoryUsed += point.memoryUsed
    memoryLimit = Math.max(memoryLimit, point.memoryLimit)
    netRx += point.netRx
    netTx += point.netTx
    blockRead += point.blockRead
    blockWrite += point.blockWrite
  }
  next.hostPoints = capPoints(
    [
      ...next.hostPoints,
      {
        at,
        cpu,
        memoryUsed,
        memoryLimit,
        memoryPercent: memoryLimit > 0 ? (memoryUsed / memoryLimit) * 100 : 0,
        netRx,
        netTx,
        blockRead,
        blockWrite,
      },
    ],
    at,
  )
  return next
}

/**
 * Оставляет точки выбранного окна.
 */
export function selectWindow(points: StatsPoint[], window: StatsWindow, now = Date.now()): StatsPoint[] {
  const from = now - WINDOW_MS[window]
  return points.filter((point) => point.at >= from)
}

/**
 * Считает скорость сети сервера как сумму скоростей контейнеров.
 */
export function toHostNetRates(
  history: HostHistory | undefined,
  window: StatsWindow,
  now = Date.now(),
): RatePoint[] {
  if (!history) return []
  const ratesByTime = new Map<number, RatePoint>()
  for (const container of uniqueContainerHistories(history)) {
    const rates = toNetRates(selectWindow(container.points, window, now))
    for (const rate of rates) {
      const current = ratesByTime.get(rate.at) ?? { at: rate.at, rxPerSec: 0, txPerSec: 0 }
      current.rxPerSec += rate.rxPerSec
      current.txPerSec += rate.txPerSec
      ratesByTime.set(rate.at, current)
    }
  }
  return [...ratesByTime.values()].sort((left, right) => left.at - right.at)
}

/**
 * Считает скорость сети по накопительным счётчикам Docker.
 */
export function toNetRates(points: StatsPoint[]): RatePoint[] {
  const rates: RatePoint[] = []
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    if (!previous || !current) continue
    const elapsedSec = (current.at - previous.at) / 1000
    if (elapsedSec <= 0) continue
    rates.push({
      at: current.at,
      rxPerSec: rateDelta(previous.netRx, current.netRx, elapsedSec),
      txPerSec: rateDelta(previous.netTx, current.netTx, elapsedSec),
    })
  }
  return rates
}

/**
 * Собирает разбор ресурсов по истории и текущим контейнерам.
 */
export function analyzeResources({
  history,
  containers,
  statsById,
  window,
  now = Date.now(),
}: {
  history: HostHistory | undefined
  containers: ContainerInfo[]
  statsById: Record<string, ContainerStats>
  window: StatsWindow
  now?: number
}): ResourceAnalysis {
  const hostPoints = selectWindow(history?.hostPoints ?? [], window, now)
  const topCpu = containers
    .flatMap((container) => {
      const stats = findContainerStats(statsById, container)
      if (!stats) return []
      return [
        {
          containerId: container.id,
          name: container.name,
          cpu: parsePercent(stats.cpuPercent),
        },
      ]
    })
    .sort((left, right) => right.cpu - left.cpu)
    .slice(0, 5)
  const topMemory = containers
    .flatMap((container) => {
      const stats = findContainerStats(statsById, container)
      if (!stats) return []
      const pair = parseSizePair(stats.memoryUsage)
      return [
        {
          containerId: container.id,
          name: container.name,
          memoryUsed: pair?.left ?? 0,
          memoryPercent: parsePercent(stats.memoryPercent),
        },
      ]
    })
    .sort((left, right) => right.memoryUsed - left.memoryUsed)
    .slice(0, 5)
  return {
    topCpu,
    topMemory,
    insights: buildInsights(history, containers, statsById, window, now),
    hostPoints,
    netRates: toHostNetRates(history, window, now),
  }
}

/**
 * Возвращает историю одного контейнера, находя его по id, shortId или имени.
 */
export function findContainerHistory(
  history: HostHistory | undefined,
  container: ContainerInfo,
): ContainerHistory | undefined {
  if (!history) return undefined
  const direct =
    history.containers[container.id] ?? history.containers[container.shortId] ?? history.containers[container.name]
  if (direct) return direct
  return uniqueContainerHistories(history).find(
    (item) => item.id === container.id || item.id.startsWith(container.shortId) || item.name === container.name,
  )
}

function toStatsPoint(stats: ContainerStats, at: number): StatsPoint {
  const memory = parseSizePair(stats.memoryUsage)
  const network = parseSizePair(stats.netIo)
  const disk = parseSizePair(stats.blockIo)
  return {
    at,
    cpu: parsePercent(stats.cpuPercent),
    memoryUsed: memory?.left ?? 0,
    memoryLimit: memory?.right ?? 0,
    memoryPercent: parsePercent(stats.memoryPercent),
    netRx: network?.left ?? 0,
    netTx: network?.right ?? 0,
    blockRead: disk?.left ?? 0,
    blockWrite: disk?.right ?? 0,
  }
}

function capPoints(points: StatsPoint[], now: number): StatsPoint[] {
  const recent = points.filter((point) => point.at >= now - WINDOW_MS['1h'])
  if (recent.length <= MAX_POINTS) return recent
  return recent.slice(recent.length - MAX_POINTS)
}

function rateDelta(previous: number, current: number, elapsedSec: number): number {
  if (current < previous) return 0
  return (current - previous) / elapsedSec
}

function buildInsights(
  history: HostHistory | undefined,
  containers: ContainerInfo[],
  statsById: Record<string, ContainerStats>,
  window: StatsWindow,
  now: number,
): ResourceInsight[] {
  const insights: ResourceInsight[] = []
  for (const container of containers) {
    const stats = findContainerStats(statsById, container)
    if (!stats) continue
    const memoryPercent = parsePercent(stats.memoryPercent)
    if (memoryPercent >= 85) {
      insights.push({
        id: `limit-${container.id}`,
        kind: 'limit',
        containerId: container.id,
        name: container.name,
        title: t('memoryNearLimit', { name: container.name }),
        detail: t('memoryNearLimitDetail', { percent: memoryPercent.toFixed(1) }),
        severity: memoryPercent >= 95 ? 'danger' : 'warn',
      })
    }
    const points = selectWindow(findContainerHistory(history, container)?.points ?? [], window, now)
    if (points.length < 4) continue
    const cpuValues = points.map((point) => point.cpu)
    const latest = cpuValues[cpuValues.length - 1] ?? 0
    const previousValues = cpuValues.slice(0, -1)
    const average = previousValues.reduce((sum, value) => sum + value, 0) / previousValues.length
    if (latest >= 20 && latest >= Math.max(average * 2, average + 30)) {
      insights.push({
        id: `spike-${container.id}`,
        kind: 'spike',
        containerId: container.id,
        name: container.name,
        title: t('cpuSpike', { name: container.name }),
        detail: t('cpuSpikeDetail', { latest: latest.toFixed(1), average: average.toFixed(1) }),
        severity: latest >= 80 ? 'danger' : 'warn',
      })
    }
  }
  return insights.sort((left, right) => severityRank(right.severity) - severityRank(left.severity))
}

function uniqueContainerHistories(history: HostHistory): ContainerHistory[] {
  const seen = new Set<string>()
  const items: ContainerHistory[] = []
  for (const item of Object.values(history.containers)) {
    if (seen.has(item.id)) continue
    seen.add(item.id)
    items.push(item)
  }
  return items
}

function severityRank(severity: ResourceInsight['severity']): number {
  if (severity === 'danger') return 3
  if (severity === 'warn') return 2
  return 1
}
