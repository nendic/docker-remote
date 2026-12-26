import { Play, RefreshCw, ScrollText, Square, Terminal, Trash2 } from 'lucide-react'
import { formatContainerState, formatDockerStatus, formatRunningFor } from '../display-utils'
import { useI18n } from '../preferences-context'
import { findContainerStats, formatMemoryUsed, isUnhealthy, parsePercent, splitPorts } from '../stats-utils'
import type { ContainerAction, ContainerInfo, ContainerStats, DetailTab } from '../types'
import { Icon } from './icon'

interface ContainerTableProps {
  containers: ContainerInfo[]
  statsById: Record<string, ContainerStats>
  selectedId: string | null
  selectedIdSet: Set<string>
  onSelect: (container: ContainerInfo) => void
  onToggleSelect: (containerId: string) => void
  onAction: (container: ContainerInfo, action: ContainerAction) => void
  onOpenTab: (container: ContainerInfo, tab: DetailTab) => void
}

export function ContainerTable({
  containers,
  statsById,
  selectedId,
  selectedIdSet,
  onSelect,
  onToggleSelect,
  onAction,
  onOpenTab,
}: ContainerTableProps) {
  const { t } = useI18n()
  return (
    <div className="table-wrap">
      <table className="data-table container-table">
        <thead>
          <tr>
            <th className="check-col">
              <span className="sr-only">{t('select')}</span>
            </th>
            <th>{t('status')}</th>
            <th className="col-name">{t('name')}</th>
            <th className="col-image">{t('image')}</th>
            <th className="col-ports">{t('ports')}</th>
            <th className="col-cpu">CPU</th>
            <th className="col-memory">{t('memory')}</th>
            <th className="col-uptime">{t('uptime')}</th>
            <th className="col-actions">{t('actions')}</th>
          </tr>
        </thead>
        <tbody>
          {containers.map((container) => (
            <ContainerRow
              key={container.id}
              container={container}
              stats={findContainerStats(statsById, container)}
              isSelected={selectedId === container.id}
              isChecked={selectedIdSet.has(container.id)}
              onSelect={onSelect}
              onToggleSelect={onToggleSelect}
              onAction={onAction}
              onOpenTab={onOpenTab}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}

interface ContainerRowProps {
  container: ContainerInfo
  stats?: ContainerStats
  isSelected: boolean
  isChecked: boolean
  onSelect: (container: ContainerInfo) => void
  onToggleSelect: (containerId: string) => void
  onAction: (container: ContainerInfo, action: ContainerAction) => void
  onOpenTab: (container: ContainerInfo, tab: DetailTab) => void
}

function ContainerRow({
  container,
  stats,
  isSelected,
  isChecked,
  onSelect,
  onToggleSelect,
  onAction,
  onOpenTab,
}: ContainerRowProps) {
  const { t } = useI18n()
  const isRunning = container.state === 'running'
  const ports = splitPorts(container.ports)
  const uptimeLabel = container.runningFor ? formatRunningFor(container.runningFor) : formatDockerStatus(container.status)
  return (
    <tr
      className={isSelected ? 'active' : ''}
      tabIndex={0}
      onClick={() => onSelect(container)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        onSelect(container)
      }}
    >
      <td className="check-col" onClick={(event) => event.stopPropagation()}>
        <input
          type="checkbox"
          checked={isChecked}
          onChange={() => onToggleSelect(container.id)}
          aria-label={t('selectContainer', { name: container.name })}
        />
      </td>
      <td>
        <span className={`badge ${badgeTone(container)}`}>
          <i className="badge-dot" aria-hidden="true" />
          {labelForState(container, t)}
        </span>
      </td>
      <td className="col-name">
        <strong title={container.name}>{container.name}</strong>
        <small title={container.shortId}>{container.shortId}</small>
      </td>
      <td className="col-image" title={container.image}>
        {container.image}
      </td>
      <td className="col-ports" title={container.ports || '—'}>
        {ports.length === 0 ? (
          '—'
        ) : (
          <span className="port-chips">
            {ports.slice(0, 3).map((port) => (
              <span key={port} className="port-chip">
                {port}
              </span>
            ))}
            {ports.length > 3 ? <span className="port-chip">+{ports.length - 3}</span> : null}
          </span>
        )}
      </td>
      <td className="metric-cell col-cpu">
        <span>{stats?.cpuPercent || '—'}</span>
        {stats ? (
          <span className="meter thin" aria-hidden="true">
            <span style={{ width: `${Math.min(parsePercent(stats.cpuPercent), 100)}%` }} />
          </span>
        ) : null}
      </td>
      <td
        className="metric-cell col-memory"
        title={stats ? `${stats.memoryUsage} · ${stats.memoryPercent}` : '—'}
      >
        <span>{stats ? formatMemoryUsed(stats.memoryUsage) : '—'}</span>
        {stats ? (
          <span className="meter thin" aria-hidden="true">
            <span style={{ width: `${Math.min(parsePercent(stats.memoryPercent), 100)}%` }} />
          </span>
        ) : null}
      </td>
      <td className="col-uptime" title={uptimeLabel} aria-label={uptimeLabel}>
        {uptimeLabel}
      </td>
      <td className="col-actions" onClick={(event) => event.stopPropagation()}>
        <div className="row-icon-actions">
          {isRunning ? (
            <button type="button" className="icon-btn" title={t('stop')} aria-label={t('stopNamed', { name: container.name })} onClick={() => onAction(container, 'stop')}>
              <Icon icon={Square} />
            </button>
          ) : (
            <button type="button" className="icon-btn" title={t('startAction')} aria-label={t('startNamed', { name: container.name })} onClick={() => onAction(container, 'start')}>
              <Icon icon={Play} />
            </button>
          )}
          <button
            type="button"
            className="icon-btn row-action-restart"
            title={t('restartAction')}
            aria-label={t('restartNamed', { name: container.name })}
            onClick={() => onAction(container, 'restart')}
          >
            <Icon icon={RefreshCw} />
          </button>
          <button type="button" className="icon-btn" title={t('logs')} aria-label={t('logsNamed', { name: container.name })} onClick={() => onOpenTab(container, 'logs')}>
            <Icon icon={ScrollText} />
          </button>
          <button
            type="button"
            className="icon-btn row-action-terminal"
            title={t('terminal')}
            aria-label={t('terminalNamed', { name: container.name })}
            onClick={() => onOpenTab(container, 'terminal')}
          >
            <Icon icon={Terminal} />
          </button>
          <button type="button" className="icon-btn danger" title={t('delete')} aria-label={t('deleteNamed', { name: container.name })} onClick={() => onAction(container, 'remove')}>
            <Icon icon={Trash2} />
          </button>
        </div>
      </td>
    </tr>
  )
}

function badgeTone(container: ContainerInfo): string {
  if (isUnhealthy(container)) return 'unhealthy'
  return container.state
}

function labelForState(container: ContainerInfo, t: ReturnType<typeof useI18n>['t']): string {
  if (isUnhealthy(container)) return t('stateProblem')
  if (container.state === 'running') return t('stateRunning')
  if (container.state === 'exited') return t('stateStopped')
  if (container.state === 'paused') return t('statePaused')
  if (container.state === 'restarting') return t('stateRestarting')
  return formatContainerState(container.state)
}
