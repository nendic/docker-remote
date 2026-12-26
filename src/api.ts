import { invoke, type InvokeArgs } from '@tauri-apps/api/core'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'
import { t } from './i18n'
import type {
  AuditEntry,
  ComposeAction,
  ComposeProject,
  ConnectionInfo,
  ContainerAction,
  ContainerDetails,
  ContainerInfo,
  ContainerStats,
  ExecResult,
  Host,
  HostDiskUsage,
  HostInput,
  HostSummary,
  ImageInfo,
  LogChunk,
  LogSnapshot,
  NetworkInfo,
  SettingsInfo,
  SshConfigHost,
  TerminalChunk,
  VolumeInfo,
} from './types'

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
}

function invokeCommand<T>(command: string, args?: InvokeArgs): Promise<T> {
  if (!isTauriRuntime()) {
    return Promise.reject(t('openDesktopApp'))
  }
  return invoke(command, args)
}

export function listHosts(): Promise<Host[]> {
  return invokeCommand('list_hosts')
}

export function saveHost(input: HostInput): Promise<Host> {
  return invokeCommand('save_host', { input })
}

export function deleteHost(hostId: string): Promise<void> {
  return invokeCommand('delete_host', { hostId })
}

export function connectHost(params: {
  hostId: string
  password?: string
  keyPassphrase?: string
  rememberDays?: number
}): Promise<ConnectionInfo> {
  return invokeCommand('connect_host', params)
}

export function disconnectHost(hostId: string): Promise<void> {
  return invokeCommand('disconnect_host', { hostId })
}

export function forgetSecret(hostId: string): Promise<void> {
  return invokeCommand('forget_secret', { hostId })
}

export function hasSavedSecret(hostId: string): Promise<boolean> {
  return invokeCommand('has_saved_secret', { hostId })
}

export function importSshConfig(): Promise<SshConfigHost[]> {
  return invokeCommand('import_ssh_config')
}

export function settingsInfo(): Promise<SettingsInfo> {
  return invokeCommand('settings_info')
}

export function exportSettings(): Promise<string> {
  return invokeCommand('export_settings')
}

export function importSettings(content: string, replace: boolean): Promise<Host[]> {
  return invokeCommand('import_settings', { content, replace })
}

export function listAudit(): Promise<AuditEntry[]> {
  return invokeCommand('list_audit')
}

export function listHostSummaries(): Promise<HostSummary[]> {
  return invokeCommand('list_host_summaries')
}

export function listContainers(hostId: string): Promise<ContainerInfo[]> {
  return invokeCommand('list_containers', { hostId })
}

export function hostCpuCount(hostId: string): Promise<number> {
  return invokeCommand('host_cpu_count', { hostId })
}

export function hostDiskUsage(hostId: string): Promise<HostDiskUsage> {
  return invokeCommand('host_disk_usage', { hostId })
}

export function listStats(hostId: string): Promise<ContainerStats[]> {
  return invokeCommand('list_stats', { hostId })
}

export function fetchLogs(hostId: string, containerId: string, tail = 400): Promise<LogSnapshot> {
  return invokeCommand('fetch_logs', { hostId, containerId, tail })
}

export function exportLogs(fileName: string, content: string): Promise<string> {
  return invokeCommand('export_logs', { fileName, content })
}

export function startLogStream(hostId: string, containerId: string, tail = 200): Promise<void> {
  return invokeCommand('start_log_stream', { hostId, containerId, tail })
}

export function stopLogStream(hostId: string, containerId: string): Promise<void> {
  return invokeCommand('stop_log_stream', { hostId, containerId })
}

export function execCommand(hostId: string, containerId: string, command: string): Promise<ExecResult> {
  return invokeCommand('exec_command', { hostId, containerId, command })
}

export function runContainerAction(
  hostId: string,
  containerId: string,
  action: ContainerAction,
  force = false,
): Promise<string> {
  return invokeCommand('container_action', { hostId, containerId, action, force })
}

export function inspectContainer(hostId: string, containerId: string): Promise<ContainerDetails> {
  return invokeCommand('inspect_container', { hostId, containerId })
}

export function listImages(hostId: string): Promise<ImageInfo[]> {
  return invokeCommand('list_images', { hostId })
}

export function pullImage(hostId: string, image: string): Promise<string> {
  return invokeCommand('pull_image', { hostId, image })
}

export function removeImage(hostId: string, image: string): Promise<string> {
  return invokeCommand('remove_image', { hostId, image })
}

export function listVolumes(hostId: string): Promise<VolumeInfo[]> {
  return invokeCommand('list_volumes', { hostId })
}

export function removeVolume(hostId: string, name: string): Promise<string> {
  return invokeCommand('remove_volume', { hostId, name })
}

export function listNetworks(hostId: string): Promise<NetworkInfo[]> {
  return invokeCommand('list_networks', { hostId })
}

export function listCompose(hostId: string): Promise<ComposeProject[]> {
  return invokeCommand('list_compose', { hostId })
}

export function composeAction(hostId: string, project: string, action: ComposeAction): Promise<string> {
  return invokeCommand('compose_action', { hostId, project, action })
}

export function composeLogs(hostId: string, project: string): Promise<LogSnapshot> {
  return invokeCommand('compose_logs', { hostId, project })
}

export function startTerminal(hostId: string, containerId: string): Promise<string> {
  return invokeCommand('start_terminal', { hostId, containerId })
}

export function startHostTerminal(hostId: string): Promise<string> {
  return invokeCommand('start_host_terminal', { hostId })
}

export function writeTerminal(sessionId: string, data: string): Promise<void> {
  return invokeCommand('write_terminal', { sessionId, data })
}

export function resizeTerminal(sessionId: string, cols: number, rows: number): Promise<void> {
  return invokeCommand('resize_terminal', { sessionId, cols, rows })
}

export function stopTerminal(sessionId: string): Promise<void> {
  return invokeCommand('stop_terminal', { sessionId })
}

export function onContainerLog(handler: (chunk: LogChunk) => void): Promise<UnlistenFn> {
  if (!isTauriRuntime()) return Promise.resolve(() => undefined)
  return listen<LogChunk>('container-log', (event) => handler(event.payload))
}

export function onTerminalData(handler: (chunk: TerminalChunk) => void): Promise<UnlistenFn> {
  if (!isTauriRuntime()) return Promise.resolve(() => undefined)
  return listen<TerminalChunk>('terminal-data', (event) => handler(event.payload))
}

export function errorMessage(error: unknown): string {
  if (typeof error === 'string') return error
  if (error instanceof Error) return error.message
  return t('unknownError')
}

export function isDangerousCommand(command: string): boolean {
  return /\b(rm|kill|dd|mkfs|shutdown|reboot|prune|drop)\b|[>|]/i.test(command)
}
