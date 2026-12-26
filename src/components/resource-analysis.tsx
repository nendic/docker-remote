import { Activity, Cpu, MemoryStick, Network } from 'lucide-react'
import { useMemo } from 'react'
import { pluralCount } from '../i18n'
import { useI18n } from '../preferences-context'
import {
  analyzeResources,
  type HostHistory,
  type ResourceInsight,
  type StatsWindow,
} from '../stats-history'
import {
  aggregateDashboardStats,
  formatBytes,
  formatHostCpuShare,
  formatPercent,
  formatRate,
  hostCpuMeter,
} from '../stats-utils'
import type { ContainerInfo, ContainerStats, HostDiskUsage } from '../types'
import { DiskUsagePanel } from './disk-usage-panel'
import { Icon } from './icon'
import { StatsChart } from './stats-chart'

interface ResourceAnalysisProps {
  history: HostHistory | undefined
  containers: ContainerInfo[]
  statsById: Record<string, ContainerStats>
  window: StatsWindow
  onWindow: (window: StatsWindow) => void
  onSelectContainer: (containerId: string) => void
  cpuCount?: number
  diskUsage?: HostDiskUsage | null
}

/**
 * Показывает разбор нагрузки CPU, памяти, сети и диска за выбранное окно.
 */
export function ResourceAnalysis({
  history,
  containers,
  statsById,
  window,
  onWindow,
  onSelectContainer,
  cpuCount = 0,
  diskUsage = null,
}: ResourceAnalysisProps) {
  const { t, locale } = useI18n()
  const analysis = useMemo(
    () => analyzeResources({ history, containers, statsById, window }),
    [history, containers, statsById, window, locale],
  )
  const metrics = useMemo(() => aggregateDashboardStats(containers, statsById), [containers, statsById])
  const hasHistory = Boolean(history?.hostPoints.length)
  const latestRate = analysis.netRates[analysis.netRates.length - 1]
  const hasNetRate = Boolean(latestRate)
  const memoryLabel =
    metrics.memoryLimit > 0
      ? `${formatBytes(metrics.memoryUsed)} / ${formatBytes(metrics.memoryLimit)}`
      : formatBytes(metrics.memoryUsed)
  const memoryMeter = metrics.memoryLimit > 0 ? (metrics.memoryUsed / metrics.memoryLimit) * 100 : 0
  const windowOptions: Array<{ id: StatsWindow; label: string }> = [
    { id: '5m', label: t('window5m') },
    { id: '15m', label: t('window15m') },
    { id: '1h', label: t('window1h') },
  ]

  return (
    <section className="board resource-analysis">
      <div className="toolbar">
        <div className="stats">
          <span className="kpi-label">
            <Icon icon={Activity} />
            {t('resources')}
          </span>
        </div>
        <div className="filter-chips" role="group" aria-label={t('statsWindow')}>
          {windowOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              className={window === option.id ? 'active' : ''}
              aria-pressed={window === option.id}
              onClick={() => onWindow(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      {!hasHistory ? (
        <div className="empty-state">
          <Icon icon={Activity} size={22} />
          <p className="empty">{t('historyAfterUpdates')}</p>
        </div>
      ) : null}
      <div className="kpi-grid kpi-grid-3">
        <article className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">
              <Icon icon={Cpu} />
              CPU
            </span>
          </div>
          <strong title={t('cpuShareTitle')}>
            {formatHostCpuShare(metrics.cpu, cpuCount)}
          </strong>
          <div className="meter" aria-hidden="true">
            <span style={{ width: `${hostCpuMeter(metrics.cpu, cpuCount)}%` }} />
          </div>
          <small>
            {cpuCount > 0
              ? t('cpuSumCores', {
                  cpu: formatPercent(metrics.cpu),
                  cores: pluralCount(cpuCount, { one: 'coreOne', few: 'coreFew', many: 'coreMany' }),
                })
              : t('cpuSumContainers')}
          </small>
        </article>
        <article className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">
              <Icon icon={MemoryStick} />
              {t('memory')}
            </span>
          </div>
          <strong title={memoryLabel}>{memoryLabel}</strong>
          <div className="meter" aria-hidden="true">
            <span style={{ width: `${Math.min(memoryMeter, 100)}%` }} />
          </div>
          <small>{t('memoryUsedNow')}</small>
        </article>
        <article className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">
              <Icon icon={Network} />
              {t('network')}
            </span>
          </div>
          <strong
            className={hasNetRate ? 'kpi-split' : undefined}
            title={hasNetRate && latestRate ? `↓ ${formatRate(latestRate.rxPerSec)} · ↑ ${formatRate(latestRate.txPerSec)}` : undefined}
          >
            {hasNetRate && latestRate ? (
              <>
                <span>↓ {formatRate(latestRate.rxPerSec)}</span>
                <span>↑ {formatRate(latestRate.txPerSec)}</span>
              </>
            ) : (
              t('collectingData')
            )}
          </strong>
          <small>
            {hasNetRate
              ? t('sampledContainers', {
                  count: pluralCount(metrics.sampled, { one: 'containerOne', few: 'containerFew', many: 'containerMany' }),
                })
              : t('needTwoHistoryPoints')}
          </small>
        </article>
      </div>
      <DiskUsagePanel usage={diskUsage} />
      <div className="stats-chart-grid">
        <StatsChart
          title="CPU"
          series={[
            {
              id: 'cpu',
              label: 'CPU',
              values: analysis.hostPoints.map((point) => point.cpu),
              color: '#d2a066',
            },
          ]}
          formatValue={formatPercent}
        />
        <StatsChart
          title={t('memory')}
          series={[
            {
              id: 'memory',
              label: t('memory'),
              values: analysis.hostPoints.map((point) => point.memoryUsed),
              color: '#7eaa9b',
            },
          ]}
          formatValue={formatBytes}
        />
        <StatsChart
          title={t('network')}
          series={[
            {
              id: 'rx',
              label: t('inbound'),
              values: analysis.netRates.map((point) => point.rxPerSec),
              color: '#d2a066',
            },
            {
              id: 'tx',
              label: t('outbound'),
              values: analysis.netRates.map((point) => point.txPerSec),
              color: '#f5c16c',
            },
          ]}
          formatValue={formatRate}
        />
      </div>
      <div className="resource-analysis-grid">
        <RankList
          title={t('topCpu')}
          titleId="resource-top-cpu"
          emptyLabel={t('noCpuData')}
          rows={analysis.topCpu.map((item) => ({
            containerId: item.containerId,
            name: item.name,
            value: formatPercent(item.cpu),
          }))}
          onSelectContainer={onSelectContainer}
        />
        <RankList
          title={t('topMemory')}
          titleId="resource-top-memory"
          emptyLabel={t('noMemoryData')}
          rows={analysis.topMemory.map((item) => ({
            containerId: item.containerId,
            name: item.name,
            value: `${formatBytes(item.memoryUsed)} · ${formatPercent(item.memoryPercent)}`,
          }))}
          onSelectContainer={onSelectContainer}
        />
      </div>
      <section className="resource-insights" aria-labelledby="resource-insights-title">
        <h3 id="resource-insights-title">{t('insights')}</h3>
        {analysis.insights.length === 0 ? (
          <p className="empty">{t('noInsights')}</p>
        ) : (
          <ul className="resource-insight-list">
            {analysis.insights.map((insight) => (
              <li key={insight.id}>
                <InsightRow insight={insight} onSelectContainer={onSelectContainer} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  )
}

interface RankRow {
  containerId: string
  name: string
  value: string
}

function RankList({
  title,
  titleId,
  emptyLabel,
  rows,
  onSelectContainer,
}: {
  title: string
  titleId: string
  emptyLabel: string
  rows: RankRow[]
  onSelectContainer: (containerId: string) => void
}) {
  return (
    <section className="resource-top" aria-labelledby={titleId}>
      <h3 id={titleId}>{title}</h3>
      {rows.length === 0 ? (
        <p className="empty">{emptyLabel}</p>
      ) : (
        <ul className="resource-top-list">
          {rows.map((row) => (
            <li key={row.containerId}>
              <button type="button" className="resource-top-row" onClick={() => onSelectContainer(row.containerId)}>
                <span title={row.name}>{row.name}</span>
                <strong>{row.value}</strong>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function InsightRow({
  insight,
  onSelectContainer,
}: {
  insight: ResourceInsight
  onSelectContainer: (containerId: string) => void
}) {
  return (
    <button
      type="button"
      className={`resource-insight ${insight.severity}`}
      onClick={() => onSelectContainer(insight.containerId)}
    >
      <span>{insight.title}</span>
      <small>{insight.detail}</small>
    </button>
  )
}
