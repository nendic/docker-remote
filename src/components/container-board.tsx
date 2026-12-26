import { Box, Play, RefreshCw, Square, Trash2 } from 'lucide-react'
import { useDeferredValue, useMemo } from 'react'
import { useI18n } from '../preferences-context'
import { aggregateDashboardStats, formatBytes, formatPercent, isUnhealthy } from '../stats-utils'
import type { ContainerAction, ContainerInfo, ContainerStats, DetailTab, HostDiskUsage, StateFilter } from '../types'
import { DiskUsagePanel } from './disk-usage-panel'
import { selectWindow, toHostNetRates, type HostHistory, type StatsWindow } from '../stats-history'
import { ContainerKpis } from './container-kpis'
import { ContainerTable } from './container-table'
import { ContainerToolbar } from './container-toolbar'
import { Icon } from './icon'
import { TableSkeleton } from './skeleton'

interface ContainerBoardProps {
  containers: ContainerInfo[]
  statsById: Record<string, ContainerStats>
  selectedId: string | null
  selectedIds: string[]
  query: string
  filter: StateFilter
  isLoading: boolean
  onQuery: (value: string) => void
  onFilter: (value: StateFilter) => void
  onRefresh: () => void
  onSelect: (container: ContainerInfo) => void
  onToggleSelect: (containerId: string) => void
  onBulk: (action: 'start' | 'stop' | 'restart' | 'remove') => void
  onAction: (container: ContainerInfo, action: ContainerAction) => void
  onOpenTab: (container: ContainerInfo, tab: DetailTab) => void
  hostHistory?: HostHistory
  statsWindow: StatsWindow
  cpuCount?: number
  diskUsage?: HostDiskUsage | null
}

export function ContainerBoard({
  containers,
  statsById,
  selectedId,
  selectedIds,
  query,
  filter,
  isLoading,
  onQuery,
  onFilter,
  onRefresh,
  onSelect,
  onToggleSelect,
  onBulk,
  onAction,
  onOpenTab,
  hostHistory,
  statsWindow,
  cpuCount = 0,
  diskUsage = null,
}: ContainerBoardProps) {
  const { t } = useI18n()
  const deferredQuery = useDeferredValue(query)
  const visible = useMemo(
    () => containers.filter((container) => matchesFilter(container, deferredQuery, filter)),
    [containers, deferredQuery, filter],
  )
  const runningCount = containers.filter((container) => container.state === 'running').length
  const stoppedCount = containers.length - runningCount
  const unhealthyCount = containers.filter(isUnhealthy).length
  const metrics = useMemo(() => aggregateDashboardStats(containers, statsById), [containers, statsById])
  const selectedIdSet = new Set(selectedIds)
  const showSkeleton = isLoading && containers.length === 0
  const showEmpty = !showSkeleton && visible.length === 0
  const memoryLabel =
    metrics.memoryLimit > 0
      ? `${formatBytes(metrics.memoryUsed)} / ${formatBytes(metrics.memoryLimit)}`
      : formatPercent(metrics.memoryPercent)
  const memoryMeter = metrics.memoryLimit > 0 ? (metrics.memoryUsed / metrics.memoryLimit) * 100 : metrics.memoryPercent
  const windowPoints = selectWindow(hostHistory?.hostPoints ?? [], statsWindow)
  const cpuSeries = windowPoints.map((point) => point.cpu)
  const memorySeries = windowPoints.map((point) => point.memoryUsed)
  const netRates = toHostNetRates(hostHistory, statsWindow)
  const latestNet = netRates[netRates.length - 1]
  const netSeries = netRates.map((point) => point.rxPerSec + point.txPerSec)

  return (
    <section className={`board ${isLoading && containers.length > 0 ? 'is-refreshing' : ''}`} aria-busy={isLoading}>
      <ContainerKpis
        containerCount={containers.length}
        runningCount={runningCount}
        stoppedCount={stoppedCount}
        metrics={metrics}
        cpuCount={cpuCount}
        memoryLabel={memoryLabel}
        memoryMeter={memoryMeter}
        cpuSeries={cpuSeries}
        memorySeries={memorySeries}
        netSeries={netSeries}
        latestNet={latestNet}
      />
      <DiskUsagePanel usage={diskUsage} />
      <ContainerToolbar
        query={query}
        filter={filter}
        total={containers.length}
        runningCount={runningCount}
        stoppedCount={stoppedCount}
        unhealthyCount={unhealthyCount}
        isLoading={isLoading}
        onQuery={onQuery}
        onFilter={onFilter}
        onRefresh={onRefresh}
      />
      {selectedIds.length > 0 ? (
        <div className="action-row bulk-row">
          <span>{t('selectedCount', { count: selectedIds.length })}</span>
          <button type="button" className="primary small" onClick={() => onBulk('start')}>
            <Icon icon={Play} />
            {t('start')}
          </button>
          <button type="button" className="ghost small" onClick={() => onBulk('stop')}>
            <Icon icon={Square} />
            {t('stopShort')}
          </button>
          <button type="button" className="ghost small" onClick={() => onBulk('restart')}>
            <Icon icon={RefreshCw} />
            {t('restart')}
          </button>
          <button type="button" className="ghost small danger" onClick={() => onBulk('remove')}>
            <Icon icon={Trash2} />
            {t('delete')}
          </button>
        </div>
      ) : null}
      {showSkeleton ? <TableSkeleton columns={8} rows={6} /> : null}
      {showEmpty ? (
        <div className="empty-state">
          <Icon icon={Box} size={22} />
          <p className="empty">{t('containersNotFound')}</p>
        </div>
      ) : null}
      {!showSkeleton && visible.length > 0 ? (
        <ContainerTable
          containers={visible}
          statsById={statsById}
          selectedId={selectedId}
          selectedIdSet={selectedIdSet}
          onSelect={onSelect}
          onToggleSelect={onToggleSelect}
          onAction={onAction}
          onOpenTab={onOpenTab}
        />
      ) : null}
    </section>
  )
}

function matchesFilter(container: ContainerInfo, query: string, filter: StateFilter): boolean {
  const haystack = `${container.name} ${container.image} ${container.id} ${container.shortId} ${container.ports}`.toLowerCase()
  if (query && !haystack.includes(query.toLowerCase())) return false
  if (filter === 'running') return container.state === 'running'
  if (filter === 'exited') return container.state !== 'running'
  if (filter === 'unhealthy') return isUnhealthy(container)
  return true
}
