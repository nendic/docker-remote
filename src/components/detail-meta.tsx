import { formatContainerState, formatCreated, formatDockerStatus, formatHealth } from '../display-utils'
import { useI18n } from '../preferences-context'
import type { ContainerDetails, ContainerInfo, ContainerStats } from '../types'
import { MetaSkeleton } from './skeleton'

interface DetailMetaProps {
  container: ContainerInfo
  details: ContainerDetails | null
  stats: ContainerStats | null
  isDetailsLoading: boolean
}

interface MetaItemData {
  label: string
  value: string
  title?: string
}

export function DetailMeta({ container, details, stats, isDetailsLoading }: DetailMetaProps) {
  const { t } = useI18n()
  if (isDetailsLoading && !details) return <MetaSkeleton />
  const items = buildMetaItems(container, details, stats, t)
  return (
    <dl className="meta">
      {items.map((item) => (
        <MetaItem key={item.label} label={item.label} value={item.value} title={item.title} />
      ))}
      <div>
        <dt>{t('ports')}</dt>
        <dd className="wrap-anywhere">{details?.ports.join(', ') || container.ports || '—'}</dd>
      </div>
    </dl>
  )
}

function buildMetaItems(
  container: ContainerInfo,
  details: ContainerDetails | null,
  stats: ContainerStats | null,
  t: ReturnType<typeof useI18n>['t'],
): MetaItemData[] {
  const created = details?.created ?? container.created
  return [
    { label: t('status'), value: formatDockerStatus(container.status), title: container.status },
    { label: t('state'), value: formatContainerState(details?.state ?? container.state) },
    { label: t('health'), value: formatHealth(details?.health || container.health || '') },
    { label: 'CPU', value: stats?.cpuPercent || '—' },
    { label: t('memory'), value: stats ? `${stats.memoryUsage} · ${stats.memoryPercent}` : '—' },
    { label: t('network'), value: stats?.netIo || '—' },
    { label: t('diskIo'), value: stats?.blockIo || '—' },
    { label: t('created'), value: formatCreated(created), title: created },
    { label: 'IP', value: details?.ipAddress || '—' },
    { label: t('restarts'), value: String(details?.restartCount ?? '—') },
  ]
}

function MetaItem({ label, value, title }: MetaItemData) {
  return (
    <div>
      <dt>{label}</dt>
      <dd title={title}>{value}</dd>
    </div>
  )
}
