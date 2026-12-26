import { useI18n } from '../preferences-context'
import { TerminalPanel } from './terminal-panel'

interface HostTerminalPanelProps {
  hostId: string
  hostName: string
}

/**
 * Показывает интерактивный SSH-терминал выбранного сервера.
 */
export function HostTerminalPanel({ hostId, hostName }: HostTerminalPanelProps) {
  const { t } = useI18n()
  return (
    <section className="board host-terminal">
      <div className="toolbar">
        <div className="stats">
          <span>{t('shell')}</span>
          <span>{hostName}</span>
        </div>
      </div>
      <p className="hint">{t('hostTerminalHint')}</p>
      <TerminalPanel hostId={hostId} isActive ariaLabel={t('hostTerminalAria')} />
    </section>
  )
}
