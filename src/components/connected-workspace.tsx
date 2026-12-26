import type { AppController } from '../use-app-controller'
import { ConnectedContainerPane } from './connected-container-pane'
import { ConnectedSectionPane } from './connected-section-pane'
import { WorkspaceNav } from './workspace-nav'

interface ConnectedWorkspaceProps {
  app: AppController
}

export function ConnectedWorkspace({ app }: ConnectedWorkspaceProps) {
  const isWideDetail = Boolean(
    app.selected && app.view === 'containers' && (app.tab === 'logs' || app.tab === 'terminal' || app.tab === 'exec'),
  )
  return (
    <>
      <WorkspaceNav view={app.view} onOpenView={app.setView} />
      <div
        className={`content ${app.view === 'containers' ? 'split-view' : ''} ${
          app.selected && app.view === 'containers' ? 'with-detail' : ''
        } ${isWideDetail ? 'detail-wide' : ''}`}
      >
        {app.view === 'containers' ? <ConnectedContainerPane app={app} /> : <ConnectedSectionPane app={app} />}
      </div>
    </>
  )
}
