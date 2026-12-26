import { X } from 'lucide-react'
import { formatContainerState } from '../display-utils'
import type { LogLine } from '../log-utils'
import { useI18n } from '../preferences-context'
import type { StatsPoint, StatsWindow } from '../stats-history'
import type { ContainerAction, ContainerDetails, ContainerInfo, ContainerStats, DetailTab, ExecResult } from '../types'
import { DetailActions, DetailTabs } from './detail-actions'
import { DetailExec } from './detail-exec'
import { DetailOverview } from './detail-overview'
import { Icon } from './icon'
import { LogPanel } from './log-panel'
import { TerminalPanel } from './terminal-panel'

interface ContainerDetailProps {
  hostId: string
  container: ContainerInfo
  details: ContainerDetails | null
  stats: ContainerStats | null
  historyPoints: StatsPoint[]
  statsWindow: StatsWindow
  onStatsWindow: (window: StatsWindow) => void
  logLines: LogLine[]
  isLogsLoading: boolean
  isDetailsLoading: boolean
  isFollowing: boolean
  isExporting: boolean
  isClosing?: boolean
  execResult: ExecResult | null
  isExecBusy: boolean
  tab: DetailTab
  onTab: (tab: DetailTab) => void
  onClose: () => void
  onAction: (action: ContainerAction) => void
  onRefreshLogs: () => void
  onToggleFollow: () => void
  onExportLogs: (content: string) => Promise<void>
  onExec: (command: string) => Promise<void>
}

export function ContainerDetail({
  hostId,
  container,
  details,
  stats,
  historyPoints,
  statsWindow,
  onStatsWindow,
  logLines,
  isLogsLoading,
  isDetailsLoading,
  isFollowing,
  isExporting,
  isClosing = false,
  execResult,
  isExecBusy,
  tab,
  onTab,
  onClose,
  onAction,
  onRefreshLogs,
  onToggleFollow,
  onExportLogs,
  onExec,
}: ContainerDetailProps) {
  const { t } = useI18n()
  const isRunning = container.state === 'running'
  const isPaused = container.state === 'paused'

  return (
    <aside className={`detail ${tab === 'logs' || tab === 'terminal' || tab === 'exec' ? 'detail-focus' : ''} ${isClosing ? 'is-closing' : ''}`}>
      <header className="detail-head">
        <div>
          <div className="detail-title">
            <h2>{container.name}</h2>
            <span className={`badge ${container.state}`}>{formatContainerState(container.state)}</span>
          </div>
          <p>
            {container.image} · {container.shortId}
          </p>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={t('closePanel')}>
          <Icon icon={X} size={18} />
        </button>
      </header>
      <DetailActions isRunning={isRunning} isPaused={isPaused} onAction={onAction} />
      <DetailTabs tab={tab} onTab={onTab} />
      {tab === 'overview' ? (
        <DetailOverview
          container={container}
          details={details}
          stats={stats}
          historyPoints={historyPoints}
          statsWindow={statsWindow}
          isDetailsLoading={isDetailsLoading}
          onStatsWindow={onStatsWindow}
        />
      ) : null}
      {tab === 'logs' ? (
        <LogPanel
          lines={logLines}
          isLogsLoading={isLogsLoading}
          isFollowing={isFollowing}
          isExporting={isExporting}
          onRefreshLogs={onRefreshLogs}
          onToggleFollow={onToggleFollow}
          onExportLogs={onExportLogs}
        />
      ) : null}
      {tab === 'exec' ? <DetailExec execResult={execResult} isExecBusy={isExecBusy} onExec={onExec} /> : null}
      {tab === 'terminal' ? (
        <TerminalPanel hostId={hostId} containerId={container.id} isActive={tab === 'terminal'} ariaLabel={t('terminalAria')} />
      ) : null}
    </aside>
  )
}
