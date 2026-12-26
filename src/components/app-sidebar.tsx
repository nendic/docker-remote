import type { AppController } from '../use-app-controller'
import { buildCopiedHost } from '../app-helpers'
import { HostSidebar } from './host-sidebar'

interface AppSidebarProps {
  app: AppController
}

export function AppSidebar({ app }: AppSidebarProps) {
  return (
    <HostSidebar
      hosts={app.hosts}
      activeHostId={app.activeHost?.id ?? null}
      connectedHostIds={app.connectedHostIds}
      groupFilter={app.groupFilter}
      isOpen={app.isSidebarOpen}
      isLoading={app.isHostsLoading}
      onClose={() => app.setIsSidebarOpen(false)}
      onSelect={(host) => void app.handleSelectHost(host)}
      onAdd={() => app.setEditingHost(null)}
      onImport={() => void app.handleImportSsh()}
      onEdit={(host) => app.setEditingHost(host)}
      onCopy={(host) => app.setEditingHost(buildCopiedHost(host, app.hosts))}
      onDelete={(host) => app.setPendingDeleteHost(host)}
      onForget={(host) => void app.handleForget(host)}
      onGroupFilter={app.setGroupFilter}
      currentView={app.view}
      isHostConnected={Boolean(app.activeConnection)}
      onOpenView={(nextView) => {
        app.setView(nextView)
        app.setIsSidebarOpen(false)
      }}
      isSettingsOpen={app.view === 'settings'}
      appVersion={app.appVersion}
      onOpenSettings={() => app.handleOpenAppView('settings')}
    />
  )
}
