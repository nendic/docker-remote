export type AuthMethod = 'key' | 'password'

export interface Host {
  id: string
  name: string
  hostname: string
  port: number
  username: string
  authMethod: AuthMethod
  keyPath?: string | null
  group?: string | null
  proxyJump?: string | null
  useSudo?: boolean
}

export interface HostInput {
  id?: string
  name: string
  hostname: string
  port: number
  username: string
  authMethod: AuthMethod
  keyPath?: string | null
  group?: string | null
  proxyJump?: string | null
  useSudo?: boolean
}

export interface SshConfigHost {
  name: string
  hostname: string
  port: number
  username: string
  keyPath?: string | null
  proxyJump?: string | null
}

export interface ContainerInfo {
  id: string
  shortId: string
  name: string
  image: string
  command: string
  created: string
  status: string
  state: string
  ports: string
  runningFor: string
  health: string
}

export interface ConnectionInfo {
  hostId: string
  dockerVersion: string
  hostname: string
  cpuCount?: number
}

export interface HostSummary {
  hostId: string
  hostName: string
  connected: boolean
  total: number
  running: number
  exited: number
  unhealthy: number
}

export interface ExecResult {
  stdout: string
  stderr: string
  exitCode: number
}

export interface LogChunk {
  hostId: string
  containerId: string
  stream: string
  data: string
}

export interface LogSnapshot {
  stdout: string
  stderr: string
}

export interface TerminalChunk {
  sessionId: string
  data: string
}

export interface ContainerStats {
  id: string
  name: string
  cpuPercent: string
  memoryUsage: string
  memoryPercent: string
  netIo: string
  blockIo: string
  pids: string
}

export type LogStreamFilter = 'all' | 'stdout' | 'stderr'

export interface ContainerDetails {
  id: string
  name: string
  image: string
  state: string
  status: string
  created: string
  startedAt: string
  restartCount: number
  platform: string
  ipAddress: string
  mounts: string[]
  env: string[]
  ports: string[]
  health: string
}

export interface ImageInfo {
  id: string
  repository: string
  tag: string
  size: string
  created: string
}

export interface VolumeInfo {
  name: string
  driver: string
  mountpoint: string
  size: string
}

export interface DiskMount {
  filesystem: string
  mount: string
  totalBytes: number
  usedBytes: number
  availableBytes: number
  usedPercent: number
}

export interface DockerDiskUsage {
  imagesBytes: number
  containersBytes: number
  volumesBytes: number
  buildCacheBytes: number
  imagesReclaimableBytes: number
  containersReclaimableBytes: number
  volumesReclaimableBytes: number
  buildCacheReclaimableBytes: number
}

export interface HostDiskUsage {
  root: DiskMount
  dockerRoot: string
  dockerMount: DiskMount | null
  docker: DockerDiskUsage
}

export interface NetworkInfo {
  id: string
  name: string
  driver: string
  scope: string
}

export interface ComposeProject {
  name: string
  status: string
  configFiles: string
}

export interface SettingsInfo {
  configDir: string
  hostsCount: number
  appVersion?: string
}

export interface AuditEntry {
  id: string
  at: string
  hostName: string
  action: string
  target: string
  result: string
}

export type ContainerAction = 'start' | 'stop' | 'restart' | 'pause' | 'unpause' | 'remove'
export type DetailTab = 'overview' | 'logs' | 'exec' | 'terminal'
export type StateFilter = 'all' | 'running' | 'exited' | 'unhealthy'
export type WorkspaceView =
  | 'containers'
  | 'images'
  | 'volumes'
  | 'networks'
  | 'compose'
  | 'resources'
  | 'summary'
  | 'journal'
  | 'shell'
  | 'settings'
export type ComposeAction = 'up' | 'down' | 'restart' | 'stop'
