import type { AppController } from '../use-app-controller'
import { HostTerminalPanel } from './host-terminal-panel'
import { JournalPanel } from './journal-panel'
import { ResourceAnalysis } from './resource-analysis'
import { ResourceBoard } from './resource-board'
import { SettingsPanel } from './settings-panel'
import { SummaryBoard } from './summary-board'

interface ConnectedSectionPaneProps {
  app: AppController
}

export function ConnectedSectionPane({ app }: ConnectedSectionPaneProps) {
  const { activeHost, activeConnection, view } = app
  if (!activeHost || !activeConnection) return null
  if (view === 'resources') {
    return (
      <ResourceAnalysis
        history={app.historyByHost[activeHost.id]}
        containers={app.containers}
        statsById={app.statsById}
        window={app.statsWindow}
        cpuCount={activeConnection.cpuCount ?? 0}
        diskUsage={app.diskByHost[activeHost.id] ?? null}
        onWindow={app.setStatsWindow}
        onSelectContainer={(containerId) => {
          const container = app.containers.find((item) => item.id === containerId)
          if (!container) return
          app.setView('containers')
          void app.handleSelectContainer(container)
        }}
      />
    )
  }
  if (view === 'images' || view === 'volumes' || view === 'networks' || view === 'compose') {
    return (
      <ResourceBoard
        key={view}
        view={view}
        images={app.images}
        volumes={app.volumes}
        networks={app.networks}
        projects={app.projects}
        composeLogs={app.composeLogText}
        isLoading={app.isResourcesLoading}
        onRefresh={() => void app.refreshResources()}
        onPull={app.handlePull}
        onRemoveImage={(image) => app.setPendingResource({ kind: 'image', name: image })}
        onRemoveVolume={(name) => app.setPendingResource({ kind: 'volume', name })}
        onComposeAction={(project, action) => void app.handleComposeAction(project, action)}
        onComposeLogs={(project) => void app.handleComposeLogs(project)}
      />
    )
  }
  if (view === 'shell') {
    return <HostTerminalPanel hostId={activeHost.id} hostName={activeHost.name} />
  }
  if (view === 'summary') {
    return <SummaryBoard items={app.summaries} isLoading={app.isResourcesLoading} onRefresh={() => void app.refreshResources()} />
  }
  if (view === 'journal') {
    return <JournalPanel items={app.auditItems} isLoading={app.isResourcesLoading} onRefresh={() => void app.refreshResources()} />
  }
  if (view === 'settings') {
    return (
      <SettingsPanel
        info={app.settings}
        appVersion={app.appVersion}
        isBusy={app.isSettingsBusy}
        onExport={app.handleExportSettings}
        onImport={app.handleImportSettings}
      />
    )
  }
  return null
}
