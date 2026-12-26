import { Box, Cpu, MemoryStick, Network } from 'lucide-react'
import { pluralCount } from '../i18n'
import { useI18n } from '../preferences-context'
import { formatHostCpuShare, formatPercent, formatRate, hostCpuMeter, type DashboardMetrics } from '../stats-utils'
import { Icon } from './icon'
import { Sparkline } from './sparkline'

interface ContainerKpisProps {
  containerCount: number
  runningCount: number
  stoppedCount: number
  metrics: DashboardMetrics
  cpuCount: number
  memoryLabel: string
  memoryMeter: number
  cpuSeries: number[]
  memorySeries: number[]
  netSeries: number[]
  latestNet?: { rxPerSec: number; txPerSec: number }
}

export function ContainerKpis({
  containerCount,
  runningCount,
  stoppedCount,
  metrics,
  cpuCount,
  memoryLabel,
  memoryMeter,
  cpuSeries,
  memorySeries,
  netSeries,
  latestNet,
}: ContainerKpisProps) {
  const { t } = useI18n()
  return (
    <div className="kpi-grid">
      <article className="kpi-card">
        <div className="kpi-head">
          <span className="kpi-label">
            <Icon icon={Box} />
            {t('containers')}
          </span>
        </div>
        <strong>{containerCount}</strong>
        <small>
          <span className="kpi-ok">{t('runningCount', { count: runningCount })}</span>
          {' · '}
          <span className="kpi-warn">{t('stoppedCount', { count: stoppedCount })}</span>
        </small>
      </article>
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
        <Sparkline values={cpuSeries} tone="cpu" />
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
        <Sparkline values={memorySeries} tone="memory" />
      </article>
      <article className="kpi-card">
        <div className="kpi-head">
          <span className="kpi-label">
            <Icon icon={Network} />
            {t('network')}
          </span>
        </div>
        <strong
          className="kpi-split"
          title={latestNet ? `↓ ${formatRate(latestNet.rxPerSec)} ↑ ${formatRate(latestNet.txPerSec)}` : t('collectNetworkSpeed')}
        >
          <span>↓ {latestNet ? formatRate(latestNet.rxPerSec) : '—'}</span>
          <span>↑ {latestNet ? formatRate(latestNet.txPerSec) : '—'}</span>
        </strong>
        <small>
          {latestNet
            ? t('sampledContainers', {
                count: pluralCount(metrics.sampled, { one: 'containerOne', few: 'containerFew', many: 'containerMany' }),
              })
            : t('speedAfterSecondSample')}
        </small>
        <Sparkline values={netSeries} tone="net" />
      </article>
    </div>
  )
}
