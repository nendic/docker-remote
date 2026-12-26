import type { AppController } from '../use-app-controller'
import { AppDialogs } from './app-dialogs'

interface AppDialogsHostProps {
  app: AppController
}

export function AppDialogsHost({ app }: AppDialogsHostProps) {
  return (
    <AppDialogs
      editingHost={app.editingHost}
      hostGroups={app.hostGroups}
      secretHost={app.secretHost}
      pendingDeleteHost={app.pendingDeleteHost}
      pendingRemove={app.pendingRemove}
      pendingBulkRemove={app.pendingBulkRemove}
      selectedCount={app.selectedIds.length}
      pendingDangerous={app.pendingDangerous}
      pendingImport={app.pendingImport}
      pendingResource={app.pendingResource}
      onCancelEdit={() => app.setEditingHost(undefined)}
      onSaveHost={app.handleSaveHost}
      onCancelSecret={() => app.setSecretHost(null)}
      onConnect={app.handleConnect}
      onCancelDeleteHost={() => app.setPendingDeleteHost(null)}
      onDeleteHost={app.handleDeleteHost}
      onCancelRemove={() => app.setPendingRemove(null)}
      onConfirmRemove={app.confirmRemove}
      onCancelBulkRemove={() => app.setPendingBulkRemove(false)}
      onConfirmBulkRemove={() => app.runBulk('remove')}
      onCancelDangerous={() => app.setPendingDangerous(null)}
      onConfirmDangerous={() => app.runExec(app.pendingDangerous ?? '')}
      onCancelImport={() => app.setPendingImport(null)}
      onConfirmImport={() =>
        app.pendingImport ? app.applyImportedSettings(app.pendingImport.content, app.pendingImport.replace) : Promise.resolve()
      }
      onCancelResource={() => app.setPendingResource(null)}
      onConfirmResource={app.confirmResource}
    />
  )
}
