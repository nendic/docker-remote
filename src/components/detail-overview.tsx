import { useI18n } from '../preferences-context'
import { selectWindow, toNetRates, type StatsPoint, type StatsWindow } from '../stats-history'
import { formatBytes, formatPercent, formatRate } from '../stats-utils'
import type { ContainerDetails, ContainerInfo, ContainerStats } from '../types'
import { DetailMeta } from './detail-meta'
import { StatsChart } from './stats-chart'

interface DetailOverviewProps {
  container: ContainerInfo
  details: ContainerDetails | null
  stats: ContainerStats | null
  historyPoints: StatsPoint[]
  statsWindow: StatsWindow
  isDetailsLoading: boolean
  onStatsWindow: (window: StatsWindow) => void
}

export function DetailOverview({
  container,
  details,
  stats,
  historyPoints,
  statsWindow,
  isDetailsLoading,
  onStatsWindow,
}: DetailOverviewProps) {
  const { t } = useI18n()
  const windowPoints = selectWindow(historyPoints, statsWindow)
  const netRates = toNetRates(windowPoints)
  const windowOptions: Array<[StatsWindow, string]> = [
    ['5m', t('window5m')],
    ['15m', t('window15m')],
    ['1h', t('window1h')],
  ]
  return (
    <div className="detail-body" aria-busy={isDetailsLoading}>
      <DetailMeta container={container} details={details} stats={stats} isDetailsLoading={isDetailsLoading} />
      <div className="stats-window-row">
        <h3>{t('load')}</h3>
        <div className="filter-chips" role="group" aria-label={t('chartPeriod')}>
          {windowOptions.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={statsWindow === id ? 'active' : ''}
              aria-pressed={statsWindow === id}
              onClick={() => onStatsWindow(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="stats-chart-grid">
        <StatsChart
          title="CPU"
          series={[{ id: 'cpu', label: 'CPU', values: windowPoints.map((point) => point.cpu), color: '#d2a066' }]}
          formatValue={formatPercent}
        />
        <StatsChart
          title={t('memory')}
          series={[{ id: 'memory', label: t('memory'), values: windowPoints.map((point) => point.memoryUsed), color: '#7eaa9b' }]}
          formatValue={formatBytes}
        />
        <StatsChart
          title={t('network')}
          series={[
            { id: 'rx', label: t('receive'), values: netRates.map((point) => point.rxPerSec), color: '#d2a066' },
            { id: 'tx', label: t('transmit'), values: netRates.map((point) => point.txPerSec), color: '#f5c16c' },
          ]}
          formatValue={formatRate}
        />
      </div>
      <h3>{t('volumes')}</h3>
      <ul className="plain-list">
        {(details?.mounts.length ? details.mounts : [isDetailsLoading ? t('loading') : t('noData')]).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  )
}
