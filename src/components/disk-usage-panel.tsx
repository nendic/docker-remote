import { HardDrive } from 'lucide-react'
import { useI18n } from '../preferences-context'
import { formatBytes } from '../stats-utils'
import type { DiskMount, HostDiskUsage } from '../types'
import { Icon } from './icon'

interface DiskUsagePanelProps {
  usage: HostDiskUsage | null
}

/**
 * Показывает занятое место на диске сервера и раскладку Docker.
 */
export function DiskUsagePanel({ usage }: DiskUsagePanelProps) {
  const { t } = useI18n()
  if (!usage) {
    return (
      <section className="disk-panel" aria-label={t('disk')}>
        <div className="disk-panel-head">
          <span className="kpi-label">
            <Icon icon={HardDrive} />
            {t('disk')}
          </span>
        </div>
        <p className="empty">{t('countingDisk')}</p>
      </section>
    )
  }
  const dockerTotal = sumDockerBytes(usage)
  return (
    <section className="disk-panel" aria-label={t('disk')}>
      <div className="disk-panel-head">
        <span className="kpi-label">
          <Icon icon={HardDrive} />
          {t('disk')}
        </span>
        <strong title={diskTitle(usage.root, t)}>
          {formatBytes(usage.root.usedBytes)} / {formatBytes(usage.root.totalBytes)}
        </strong>
      </div>
      <DiskMeter mount={usage.root} label={t('serverMount', { mount: usage.root.mount })} t={t} />
      {usage.dockerMount ? (
        <DiskMeter mount={usage.dockerMount} label={t('dockerMount', { mount: usage.dockerMount.mount })} t={t} />
      ) : null}
      <dl className="disk-breakdown">
        <DiskFact label={t('images')} bytes={usage.docker.imagesBytes} />
        <DiskFact label={t('containers')} bytes={usage.docker.containersBytes} />
        <DiskFact label={t('volumes')} bytes={usage.docker.volumesBytes} />
        <DiskFact label={t('buildCache')} bytes={usage.docker.buildCacheBytes} />
        <DiskFact label={t('dockerTotal')} bytes={dockerTotal} />
      </dl>
    </section>
  )
}

function DiskMeter({
  mount,
  label,
  t,
}: {
  mount: DiskMount
  label: string
  t: ReturnType<typeof useI18n>['t']
}) {
  return (
    <div className="disk-meter">
      <div className="disk-meter-head">
        <span>{label}</span>
        <span>
          {t('diskFree', {
            used: formatBytes(mount.usedBytes),
            free: formatBytes(mount.availableBytes),
            percent: mount.usedPercent.toFixed(0),
          })}
        </span>
      </div>
      <div className="meter" aria-hidden="true">
        <span style={{ width: `${Math.min(Math.max(mount.usedPercent, 0), 100)}%` }} />
      </div>
    </div>
  )
}

function DiskFact({ label, bytes }: { label: string; bytes: number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{formatBytes(bytes)}</dd>
    </div>
  )
}

function diskTitle(mount: DiskMount, t: ReturnType<typeof useI18n>['t']): string {
  return t('diskTitle', {
    filesystem: mount.filesystem,
    mount: mount.mount,
    used: formatBytes(mount.usedBytes),
    total: formatBytes(mount.totalBytes),
  })
}

function sumDockerBytes(usage: HostDiskUsage): number {
  return (
    usage.docker.imagesBytes +
    usage.docker.containersBytes +
    usage.docker.volumesBytes +
    usage.docker.buildCacheBytes
  )
}
