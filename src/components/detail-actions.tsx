import { Pause, Play, RefreshCw, Square, Terminal, Trash2 } from 'lucide-react'
import { useI18n } from '../preferences-context'
import type { ContainerAction, DetailTab } from '../types'
import { Icon } from './icon'

interface DetailActionsProps {
  isRunning: boolean
  isPaused: boolean
  onAction: (action: ContainerAction) => void
}

export function DetailActions({ isRunning, isPaused, onAction }: DetailActionsProps) {
  const { t } = useI18n()
  return (
    <div className="action-row">
      <button type="button" className="primary small" onClick={() => onAction('start')} disabled={isRunning} aria-label={t('start')}>
        <Icon icon={Play} />
        <span className="btn-label">{t('start')}</span>
      </button>
      <button type="button" className="ghost small" onClick={() => onAction('stop')} disabled={!isRunning && !isPaused} aria-label={t('stopShort')}>
        <Icon icon={Square} />
        <span className="btn-label">{t('stopShort')}</span>
      </button>
      <button type="button" className="ghost small" onClick={() => onAction('restart')} aria-label={t('restart')}>
        <Icon icon={RefreshCw} />
        <span className="btn-label">{t('restart')}</span>
      </button>
      <button
        type="button"
        className="ghost small"
        onClick={() => onAction(isPaused ? 'unpause' : 'pause')}
        disabled={!isRunning && !isPaused}
        aria-label={isPaused ? t('unpause') : t('pause')}
      >
        <Icon icon={Pause} />
        <span className="btn-label">{isPaused ? t('unpause') : t('pause')}</span>
      </button>
      <button type="button" className="ghost small danger" onClick={() => onAction('remove')} aria-label={t('delete')}>
        <Icon icon={Trash2} />
        <span className="btn-label">{t('delete')}</span>
      </button>
    </div>
  )
}

interface DetailTabsProps {
  tab: DetailTab
  onTab: (tab: DetailTab) => void
}

export function DetailTabs({ tab, onTab }: DetailTabsProps) {
  const { t } = useI18n()
  return (
    <div className="tabs">
      <button type="button" className={tab === 'overview' ? 'active' : ''} onClick={() => onTab('overview')} aria-label={t('overview')}>
        {t('overview')}
      </button>
      <button type="button" className={tab === 'logs' ? 'active' : ''} onClick={() => onTab('logs')} aria-label={t('logs')}>
        {t('logs')}
      </button>
      <button type="button" className={tab === 'exec' ? 'active' : ''} onClick={() => onTab('exec')} aria-label={t('command')}>
        {t('command')}
      </button>
      <button type="button" className={tab === 'terminal' ? 'active' : ''} onClick={() => onTab('terminal')} aria-label={t('terminal')}>
        <Icon icon={Terminal} />
        <span className="btn-label">{t('terminal')}</span>
      </button>
    </div>
  )
}
