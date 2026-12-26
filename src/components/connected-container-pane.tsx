import { findContainerHistory } from '../stats-history'
import type { AppController } from '../use-app-controller'
import { ContainerBoard } from './container-board'
import { ContainerDetail } from './container-detail'

interface ConnectedContainerPaneProps {
  app: AppController
}

export function ConnectedContainerPane({ app }: ConnectedContainerPaneProps) {
  const { activeHost, activeConnection, selected } = app
  if (!activeHost || !activeConnection) return null
  return (
    <>
      <ContainerBoard
        containers={app.containers}
        statsById={app.statsById}
        selectedId={selected?.id ?? null}
        selectedIds={app.selectedIds}
        query={app.query}
        filter={app.filter}
        isLoading={app.isContainersLoading}
        onQuery={app.setQuery}
        onFilter={app.setFilter}
        onRefresh={() => void app.refreshContainers(activeHost.id)}
        onSelect={(container) => void app.handleSelectContainer(container)}
        onToggleSelect={(containerId) =>
          app.setSelectedIds((current) =>
            current.includes(containerId) ? current.filter((id) => id !== containerId) : [...current, containerId],
          )
        }
        onBulk={(action) => void app.handleBulk(action)}
        onAction={(container, action) => void app.handleRowAction(container, action)}
        onOpenTab={(container, nextTab) => void app.handleOpenContainerTab(container, nextTab)}
        hostHistory={app.historyByHost[activeHost.id]}
        statsWindow={app.statsWindow}
        cpuCount={activeConnection.cpuCount ?? 0}
        diskUsage={app.diskByHost[activeHost.id] ?? null}
      />
      {selected ? (
        <ContainerDetail
          hostId={activeHost.id}
          container={selected}
          details={app.details}
          stats={app.statsById[selected.id] ?? app.statsById[selected.shortId] ?? app.statsById[selected.name] ?? null}
          historyPoints={findContainerHistory(app.historyByHost[activeHost.id], selected)?.points ?? []}
          statsWindow={app.statsWindow}
          onStatsWindow={app.setStatsWindow}
          logLines={app.logLines}
          isLogsLoading={app.isLogsLoading}
          isDetailsLoading={app.isDetailsLoading}
          isFollowing={app.isFollowing}
          isExporting={app.isExporting}
          isClosing={app.isDetailClosing}
          execResult={app.execResult}
          isExecBusy={app.isExecBusy}
          tab={app.tab}
          onTab={app.setTab}
          onClose={app.handleCloseDetail}
          onAction={(action) => void app.handleAction(action)}
          onRefreshLogs={() => void app.handleRefreshLogs()}
          onToggleFollow={() => void app.handleToggleFollow()}
          onExportLogs={app.handleExportLogs}
          onExec={app.handleExec}
        />
      ) : null}
    </>
  )
}
