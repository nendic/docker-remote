import { ArrowLeft, LayoutDashboard, Plus, ScrollText, Upload } from 'lucide-react'
import { useI18n } from '../preferences-context'
import type { AppController } from '../use-app-controller'
import { Icon } from './icon'
import { JournalPanel } from './journal-panel'
import { SettingsPanel } from './settings-panel'
import { SummaryBoard } from './summary-board'

interface DisconnectedWorkspaceProps {
  app: AppController
}

export function DisconnectedWorkspace({ app }: DisconnectedWorkspaceProps) {
  const { t } = useI18n()
  if (app.view === 'summary' || app.view === 'journal' || app.view === 'settings') {
    return (
      <div className="content">
        <div className="row-actions">
          <button type="button" className="ghost" onClick={() => app.setView('containers')}>
            <Icon icon={ArrowLeft} />
            {t('back')}
          </button>
        </div>
        {app.view === 'summary' ? (
          <SummaryBoard items={app.summaries} isLoading={app.isResourcesLoading} onRefresh={() => void app.refreshResources()} />
        ) : null}
        {app.view === 'journal' ? (
          <JournalPanel items={app.auditItems} isLoading={app.isResourcesLoading} onRefresh={() => void app.refreshResources()} />
        ) : null}
        {app.view === 'settings' ? (
          <SettingsPanel
            info={app.settings}
            appVersion={app.appVersion}
            isBusy={app.isSettingsBusy}
            onExport={app.handleExportSettings}
            onImport={app.handleImportSettings}
          />
        ) : null}
      </div>
    )
  }

  return (
    <section className="hero">
      <h2>{t('startWithServer')}</h2>
      <p>{t('startWithServerHint')}</p>
      <div className="row-actions">
        <button type="button" className="primary" onClick={() => app.setEditingHost(null)}>
          <Icon icon={Plus} />
          {t('addServer')}
        </button>
        <button type="button" className="ghost" onClick={() => void app.handleImportSsh()}>
          <Icon icon={Upload} />
          {t('importFromSshConfig')}
        </button>
      </div>
      <div className="hero-links">
        <button type="button" className="ghost" onClick={() => app.handleOpenAppView('summary')}>
          <Icon icon={LayoutDashboard} />
          {t('summary')}
        </button>
        <button type="button" className="ghost" onClick={() => app.handleOpenAppView('journal')}>
          <Icon icon={ScrollText} />
          {t('journal')}
        </button>
      </div>
    </section>
  )
}
