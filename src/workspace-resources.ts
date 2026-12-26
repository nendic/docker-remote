import {
  listAudit,
  listCompose,
  listHostSummaries,
  listImages,
  listNetworks,
  listVolumes,
  settingsInfo,
} from './api'
import type {
  AuditEntry,
  ComposeProject,
  HostSummary,
  ImageInfo,
  NetworkInfo,
  SettingsInfo,
  VolumeInfo,
  WorkspaceView,
} from './types'

export type ResourceSnapshot =
  | { kind: 'images'; items: ImageInfo[] }
  | { kind: 'volumes'; items: VolumeInfo[] }
  | { kind: 'networks'; items: NetworkInfo[] }
  | { kind: 'compose'; items: ComposeProject[] }
  | { kind: 'summary'; items: HostSummary[] }
  | { kind: 'journal'; items: AuditEntry[] }
  | { kind: 'settings'; info: SettingsInfo }
  | { kind: 'none' }

interface LoadWorkspaceResourcesInput {
  view: WorkspaceView
  hostId: string | null
}

/**
 * Загружает данные текущего раздела без записи в состояние React.
 */
export async function loadWorkspaceResources({
  view,
  hostId,
}: LoadWorkspaceResourcesInput): Promise<ResourceSnapshot> {
  if (hostId && view === 'images') return { kind: 'images', items: await listImages(hostId) }
  if (hostId && view === 'volumes') return { kind: 'volumes', items: await listVolumes(hostId) }
  if (hostId && view === 'networks') return { kind: 'networks', items: await listNetworks(hostId) }
  if (hostId && view === 'compose') return { kind: 'compose', items: await listCompose(hostId) }
  if (view === 'summary') return { kind: 'summary', items: await listHostSummaries() }
  if (view === 'journal') return { kind: 'journal', items: await listAudit() }
  if (view === 'settings') return { kind: 'settings', info: await settingsInfo() }
  return { kind: 'none' }
}
