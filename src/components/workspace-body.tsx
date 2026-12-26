import { useI18n } from '../preferences-context'
import type { AppController } from '../use-app-controller'
import { ConnectedWorkspace } from './connected-workspace'
import { DisconnectedWorkspace } from './disconnected-workspace'
import { TableSkeleton } from './skeleton'

interface WorkspaceBodyProps {
  app: AppController
}

export function WorkspaceBody({ app }: WorkspaceBodyProps) {
  const { t } = useI18n()
  if (app.connectingHostId) {
    return (
      <div className="content">
        <section className="board" aria-busy="true">
          <div className="toolbar">
            <div className="stats">
              <span>{t('connectingToServer')}</span>
            </div>
          </div>
          <TableSkeleton columns={8} rows={6} />
        </section>
      </div>
    )
  }
  if (!app.activeHost || !app.activeConnection) return <DisconnectedWorkspace app={app} />
  return <ConnectedWorkspace app={app} />
}
