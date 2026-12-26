import { Menu, Unplug, X } from 'lucide-react'
import { useI18n } from '../preferences-context'
import type { AppController } from '../use-app-controller'
import { AppMenu } from './app-menu'
import { Icon } from './icon'

interface WorkspaceTopbarProps {
  app: AppController
}

export function WorkspaceTopbar({ app }: WorkspaceTopbarProps) {
  const { t } = useI18n()
  const subtitle = getTopbarSubtitle(app, t)
  return (
    <>
      <header className="topbar">
        <button type="button" className="icon-btn menu-btn" onClick={() => app.setIsSidebarOpen(true)} aria-label={t('servers')}>
          <Icon icon={Menu} size={18} />
        </button>
        <div>
          <h1>{app.activeHost ? app.activeHost.name : t('chooseServer')}</h1>
          <p>{subtitle}</p>
        </div>
        <div className="topbar-actions">
          <AppMenu currentView={app.view} onOpen={app.handleOpenAppView} />
          {app.activeHost && app.activeConnection ? (
            <button type="button" className="ghost" onClick={() => void app.handleDisconnect()}>
              <Icon icon={Unplug} />
              {t('disconnect')}
            </button>
          ) : null}
        </div>
      </header>
      {app.banner ? (
        <div className={`banner ${app.bannerTone === 'info' ? 'info' : ''}`} role="status" aria-live="polite">
          <span>{app.banner}</span>
          <button type="button" className="icon-btn" onClick={() => app.setBanner('')} aria-label={t('hide')}>
            <Icon icon={X} size={18} />
          </button>
        </div>
      ) : null}
    </>
  )
}

function getTopbarSubtitle(app: AppController, t: ReturnType<typeof useI18n>['t']): string {
  if (app.connectingHostId) return t('connectingToServer')
  if (app.activeConnection) return `${app.activeConnection.hostname} · Docker ${app.activeConnection.dockerVersion}`
  if (app.isHostsLoading) return t('loadingServers')
  return t('connectHint')
}
