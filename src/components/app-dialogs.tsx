import { useI18n } from '../preferences-context'
import type { ContainerInfo, Host, HostInput } from '../types'
import { ConfirmDialog } from './confirm-dialog'
import { HostForm } from './host-form'
import { SecretDialog } from './secret-dialog'

export type PendingResourceKind = 'image' | 'volume' | 'compose-down' | 'compose-stop' | 'compose-restart'

export interface PendingResource {
  kind: PendingResourceKind
  name: string
}

interface AppDialogsProps {
  editingHost: Host | null | undefined
  hostGroups: string[]
  secretHost: Host | null
  pendingDeleteHost: Host | null
  pendingRemove: ContainerInfo | null
  pendingBulkRemove: boolean
  selectedCount: number
  pendingDangerous: string | null
  pendingImport: { content: string; replace: boolean } | null
  pendingResource: PendingResource | null
  onCancelEdit: () => void
  onSaveHost: (input: HostInput) => Promise<void>
  onCancelSecret: () => void
  onConnect: (secret: { password?: string; keyPassphrase?: string; rememberDays?: number }) => Promise<void>
  onCancelDeleteHost: () => void
  onDeleteHost: () => Promise<void>
  onCancelRemove: () => void
  onConfirmRemove: () => Promise<void>
  onCancelBulkRemove: () => void
  onConfirmBulkRemove: () => Promise<void>
  onCancelDangerous: () => void
  onConfirmDangerous: () => Promise<void>
  onCancelImport: () => void
  onConfirmImport: () => Promise<void>
  onCancelResource: () => void
  onConfirmResource: () => Promise<void>
}

export function AppDialogs({
  editingHost,
  hostGroups,
  secretHost,
  pendingDeleteHost,
  pendingRemove,
  pendingBulkRemove,
  selectedCount,
  pendingDangerous,
  pendingImport,
  pendingResource,
  onCancelEdit,
  onSaveHost,
  onCancelSecret,
  onConnect,
  onCancelDeleteHost,
  onDeleteHost,
  onCancelRemove,
  onConfirmRemove,
  onCancelBulkRemove,
  onConfirmBulkRemove,
  onCancelDangerous,
  onConfirmDangerous,
  onCancelImport,
  onConfirmImport,
  onCancelResource,
  onConfirmResource,
}: AppDialogsProps) {
  return (
    <>
      {editingHost !== undefined ? (
        <HostForm
          key={editingHost?.id || `copy-${editingHost?.hostname ?? 'new'}-${editingHost?.name ?? ''}`}
          host={editingHost}
          groups={hostGroups}
          onCancel={onCancelEdit}
          onSave={onSaveHost}
        />
      ) : null}
      {secretHost ? <SecretDialog host={secretHost} onCancel={onCancelSecret} onSubmit={onConnect} /> : null}
      <PendingConfirms
        pendingDeleteHost={pendingDeleteHost}
        pendingRemove={pendingRemove}
        pendingBulkRemove={pendingBulkRemove}
        selectedCount={selectedCount}
        pendingDangerous={pendingDangerous}
        pendingImport={pendingImport}
        pendingResource={pendingResource}
        onCancelDeleteHost={onCancelDeleteHost}
        onDeleteHost={onDeleteHost}
        onCancelRemove={onCancelRemove}
        onConfirmRemove={onConfirmRemove}
        onCancelBulkRemove={onCancelBulkRemove}
        onConfirmBulkRemove={onConfirmBulkRemove}
        onCancelDangerous={onCancelDangerous}
        onConfirmDangerous={onConfirmDangerous}
        onCancelImport={onCancelImport}
        onConfirmImport={onConfirmImport}
        onCancelResource={onCancelResource}
        onConfirmResource={onConfirmResource}
      />
    </>
  )
}

function PendingConfirms({
  pendingDeleteHost,
  pendingRemove,
  pendingBulkRemove,
  selectedCount,
  pendingDangerous,
  pendingImport,
  pendingResource,
  onCancelDeleteHost,
  onDeleteHost,
  onCancelRemove,
  onConfirmRemove,
  onCancelBulkRemove,
  onConfirmBulkRemove,
  onCancelDangerous,
  onConfirmDangerous,
  onCancelImport,
  onConfirmImport,
  onCancelResource,
  onConfirmResource,
}: Pick<
  AppDialogsProps,
  | 'pendingDeleteHost'
  | 'pendingRemove'
  | 'pendingBulkRemove'
  | 'selectedCount'
  | 'pendingDangerous'
  | 'pendingImport'
  | 'pendingResource'
  | 'onCancelDeleteHost'
  | 'onDeleteHost'
  | 'onCancelRemove'
  | 'onConfirmRemove'
  | 'onCancelBulkRemove'
  | 'onConfirmBulkRemove'
  | 'onCancelDangerous'
  | 'onConfirmDangerous'
  | 'onCancelImport'
  | 'onConfirmImport'
  | 'onCancelResource'
  | 'onConfirmResource'
>) {
  const { t } = useI18n()
  return (
    <>
      {pendingDeleteHost ? (
        <ConfirmDialog
          title={t('deleteServerTitle')}
          message={t('deleteServerMessage', { name: pendingDeleteHost.name })}
          confirmLabel={t('delete')}
          isDanger
          onCancel={onCancelDeleteHost}
          onConfirm={onDeleteHost}
        />
      ) : null}
      {pendingRemove ? (
        <ConfirmDialog
          title={t('deleteContainerTitle')}
          message={t('deleteContainerMessage', { name: pendingRemove.name })}
          confirmLabel={t('delete')}
          isDanger
          onCancel={onCancelRemove}
          onConfirm={onConfirmRemove}
        />
      ) : null}
      {pendingBulkRemove ? (
        <ConfirmDialog
          title={t('deleteSelectedTitle')}
          message={t('deleteSelectedMessage', { count: selectedCount })}
          confirmLabel={t('delete')}
          isDanger
          onCancel={onCancelBulkRemove}
          onConfirm={onConfirmBulkRemove}
        />
      ) : null}
      {pendingDangerous ? (
        <ConfirmDialog
          title={t('dangerousTitle')}
          message={t('dangerousMessage', { command: pendingDangerous })}
          confirmLabel={t('execute')}
          isDanger
          onCancel={onCancelDangerous}
          onConfirm={onConfirmDangerous}
        />
      ) : null}
      {pendingImport ? (
        <ConfirmDialog
          title={pendingImport.replace ? t('replaceSettingsTitle') : t('importSettingsTitle')}
          message={pendingImport.replace ? t('replaceSettingsMessage') : t('importSettingsMessage')}
          confirmLabel={pendingImport.replace ? t('replace') : t('importAction')}
          isDanger={pendingImport.replace}
          onCancel={onCancelImport}
          onConfirm={onConfirmImport}
        />
      ) : null}
      {pendingResource ? (
        <ConfirmDialog
          title={resourceConfirmTitle(pendingResource.kind, t)}
          message={resourceConfirmMessage(pendingResource.kind, pendingResource.name, t)}
          confirmLabel={t('continueAction')}
          isDanger
          onCancel={onCancelResource}
          onConfirm={onConfirmResource}
        />
      ) : null}
    </>
  )
}

function resourceConfirmTitle(kind: PendingResourceKind, t: ReturnType<typeof useI18n>['t']): string {
  if (kind === 'image') return t('deleteImageTitle')
  if (kind === 'volume') return t('deleteVolumeTitle')
  if (kind === 'compose-stop') return t('stopComposeTitle')
  if (kind === 'compose-restart') return t('restartComposeTitle')
  return t('downComposeTitle')
}

function resourceConfirmMessage(kind: PendingResourceKind, name: string, t: ReturnType<typeof useI18n>['t']): string {
  if (kind === 'image') return t('deleteImageMessage', { name })
  if (kind === 'volume') return t('deleteVolumeMessage', { name })
  if (kind === 'compose-stop') return t('stopComposeMessage', { name })
  if (kind === 'compose-restart') return t('restartComposeMessage', { name })
  return t('downComposeMessage', { name })
}
