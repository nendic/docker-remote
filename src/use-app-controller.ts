import { useEffect, useMemo, useRef, useState } from 'react'
import {
  composeAction,
  composeLogs,
  connectHost,
  deleteHost,
  disconnectHost,
  errorMessage,
  execCommand,
  exportLogs,
  exportSettings,
  fetchLogs,
  forgetSecret,
  hostCpuCount,
  hostDiskUsage,
  importSettings,
  importSshConfig,
  inspectContainer,
  isDangerousCommand,
  listContainers,
  listHosts,
  listStats,
  onContainerLog,
  pullImage,
  removeImage,
  removeVolume,
  runContainerAction,
  saveHost,
  settingsInfo,
  startLogStream,
  stopLogStream,
} from './api'
import { appendLogChunk, splitLogLines, type LogLine } from './log-utils'
import { appendHostHistory, type HostHistory, type StatsWindow } from './stats-history'
import { DETAIL_MOTION_MS, getMotionDuration } from './motion'
import { runSequentially } from './sequential'
import { APP_VERSION, getAppVersion } from './app-version'
import { DISK_REFRESH_INTERVAL_MS, isConnectionError, mapStats, REFRESH_INTERVAL_MS, shouldAskSecret } from './app-helpers'
import { displayError, translateError } from './error-i18n'
import { t } from './i18n'
import { getLocale } from './preferences'
import { loadWorkspaceResources, type ResourceSnapshot } from './workspace-resources'
import type {
  AuditEntry,
  ComposeAction,
  ComposeProject,
  ConnectionInfo,
  ContainerAction,
  ContainerDetails,
  ContainerInfo,
  ContainerStats,
  DetailTab,
  ExecResult,
  Host,
  HostDiskUsage,
  HostInput,
  HostSummary,
  ImageInfo,
  NetworkInfo,
  SettingsInfo,
  StateFilter,
  VolumeInfo,
  WorkspaceView,
} from './types'

export type AppController = ReturnType<typeof useAppController>

export function useAppController() {
  const [hosts, setHosts] = useState<Host[]>([])
  const [activeHost, setActiveHost] = useState<Host | null>(null)
  const [connections, setConnections] = useState<Record<string, ConnectionInfo>>({})
  const [containers, setContainers] = useState<ContainerInfo[]>([])
  const [statsById, setStatsById] = useState<Record<string, ContainerStats>>({})
  const [diskByHost, setDiskByHost] = useState<Record<string, HostDiskUsage>>({})
  const [historyByHost, setHistoryByHost] = useState<Record<string, HostHistory>>({})
  const [statsWindow, setStatsWindow] = useState<StatsWindow>('15m')
  const [selected, setSelected] = useState<ContainerInfo | null>(null)
  const [isDetailClosing, setIsDetailClosing] = useState(false)
  const detailCloseTimerRef = useRef<number | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [details, setDetails] = useState<ContainerDetails | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<StateFilter>('all')
  const [tab, setTab] = useState<DetailTab>('overview')
  const [view, setView] = useState<WorkspaceView>('containers')
  const [groupFilter, setGroupFilter] = useState('')
  const [logLines, setLogLines] = useState<LogLine[]>([])
  const [isFollowing, setIsFollowing] = useState(false)
  const [execResult, setExecResult] = useState<ExecResult | null>(null)
  const [banner, setBanner] = useState('')
  const [bannerTone, setBannerTone] = useState<'error' | 'info'>('error')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isHostsLoading, setIsHostsLoading] = useState(true)
  const [isContainersLoading, setIsContainersLoading] = useState(false)
  const [isDetailsLoading, setIsDetailsLoading] = useState(false)
  const [connectingHostId, setConnectingHostId] = useState<string | null>(null)
  const [isLogsLoading, setIsLogsLoading] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [isExecBusy, setIsExecBusy] = useState(false)
  const [isResourcesLoading, setIsResourcesLoading] = useState(false)
  const [editingHost, setEditingHost] = useState<Host | null | undefined>(undefined)
  const [secretHost, setSecretHost] = useState<Host | null>(null)
  const [pendingDeleteHost, setPendingDeleteHost] = useState<Host | null>(null)
  const [pendingRemove, setPendingRemove] = useState<ContainerInfo | null>(null)
  const [pendingBulkRemove, setPendingBulkRemove] = useState(false)
  const [pendingDangerous, setPendingDangerous] = useState<string | null>(null)
  const [pendingResource, setPendingResource] = useState<{
    kind: 'image' | 'volume' | 'compose-down' | 'compose-stop' | 'compose-restart'
    name: string
  } | null>(null)
  const [images, setImages] = useState<ImageInfo[]>([])
  const [volumes, setVolumes] = useState<VolumeInfo[]>([])
  const [networks, setNetworks] = useState<NetworkInfo[]>([])
  const [projects, setProjects] = useState<ComposeProject[]>([])
  const [composeLogText, setComposeLogText] = useState('')
  const [summaries, setSummaries] = useState<HostSummary[]>([])
  const [auditItems, setAuditItems] = useState<AuditEntry[]>([])
  const [settings, setSettings] = useState<SettingsInfo | null>(null)
  const [appVersion, setAppVersion] = useState(APP_VERSION)
  const [isSettingsBusy, setIsSettingsBusy] = useState(false)
  const [pendingImport, setPendingImport] = useState<{ content: string; replace: boolean } | null>(null)

  const connectedHostIds = useMemo(() => Object.keys(connections), [connections])
  const locale = getLocale()
  const hostGroups = useMemo(
    () =>
      Array.from(new Set(hosts.map((item) => item.group).filter((value): value is string => Boolean(value)))).sort((left, right) =>
        left.localeCompare(right, locale),
      ),
    [hosts, locale],
  )
  const activeConnection = activeHost ? connections[activeHost.id] : undefined

  useEffect(() => {
    void refreshHosts()
  }, [])

  useEffect(() => {
    void getAppVersion().then(setAppVersion)
  }, [])

  useEffect(() => {
    return () => {
      if (detailCloseTimerRef.current !== null) window.clearTimeout(detailCloseTimerRef.current)
    }
  }, [])

  const selectedIdRef = useRef<string | null>(null)
  const activeHostIdRef = useRef<string | null>(null)
  const viewRef = useRef<WorkspaceView>('containers')
  const isFollowingRef = useRef(false)
  const isRefreshingRef = useRef(false)
  const isFollowBusyRef = useRef(false)
  const hasLoadedHostsRef = useRef(false)
  const previousStatesRef = useRef<Record<string, string>>({})
  const hostRequestRef = useRef(0)
  const inspectRequestRef = useRef(0)
  const logsRequestRef = useRef(0)
  const resourcesRequestRef = useRef(0)
  const containersRequestRef = useRef(0)
  const followRequestRef = useRef(0)
  const logLinesLengthRef = useRef(0)
  useEffect(() => {
    logLinesLengthRef.current = logLines.length
  }, [logLines.length])
  useEffect(() => {
    selectedIdRef.current = selected?.id ?? null
  }, [selected?.id])
  useEffect(() => {
    activeHostIdRef.current = activeHost?.id ?? null
  }, [activeHost?.id])
  useEffect(() => {
    viewRef.current = view
  }, [view])

  useEffect(() => {
    isFollowingRef.current = isFollowing
  }, [isFollowing])

  useEffect(() => {
    let isCancelled = false
    let unlisten: (() => void) | undefined
    void onContainerLog((chunk) => {
      if (isCancelled || !isFollowingRef.current) return
      if (chunk.hostId !== activeHostIdRef.current) return
      if (chunk.containerId !== selectedIdRef.current) return
      setLogLines((previous) => appendLogChunk(previous, chunk.stream, chunk.data))
    }).then((fn) => {
      if (isCancelled) {
        fn()
        return
      }
      unlisten = fn
    })
    return () => {
      isCancelled = true
      unlisten?.()
    }
  }, [])

  async function refreshHosts() {
    if (!hasLoadedHostsRef.current) setIsHostsLoading(true)
    try {
      setHosts(await listHosts())
      hasLoadedHostsRef.current = true
    } catch (error) {
      showBanner(displayError(error))
    } finally {
      setIsHostsLoading(false)
    }
  }

  function showBanner(message: string, tone: 'error' | 'info' = 'error') {
    setBannerTone(tone)
    setBanner(message)
  }

  async function refreshContainers(hostId: string, silent = false) {
    if (silent && isRefreshingRef.current) return
    const requestId = ++containersRequestRef.current
    isRefreshingRef.current = true
    if (!silent) setIsContainersLoading(true)
    try {
      let statsError: unknown = null
      const [items, stats] = await Promise.all([
        listContainers(hostId),
        listStats(hostId).catch((error: unknown) => {
          statsError = error
          return null
        }),
      ])
      if (requestId !== containersRequestRef.current || activeHostIdRef.current !== hostId) return
      notifyStoppedContainers(items)
      setContainers(items)
      setSelected((current) => {
        if (!current) return current
        return items.find((item) => item.id === current.id) ?? null
      })
      if (stats) {
        setStatsById(mapStats(stats))
        setHistoryByHost((current) => ({
          ...current,
          [hostId]: appendHostHistory(current[hostId], stats),
        }))
      } else if (statsError) {
        const message = errorMessage(statsError)
        if (!silent || isConnectionError(message)) showBanner(translateError(message))
      }
      if (!silent) void refreshDiskUsage(hostId)
    } catch (error) {
      if (requestId !== containersRequestRef.current || activeHostIdRef.current !== hostId) return
      const message = errorMessage(error)
      if (!silent || isConnectionError(message)) showBanner(translateError(message))
    } finally {
      if (requestId === containersRequestRef.current) {
        isRefreshingRef.current = false
        setIsContainersLoading(false)
      }
    }
  }

  function notifyStoppedContainers(items: ContainerInfo[]) {
    const previous = previousStatesRef.current
    const stopped = items.filter((item) => previous[item.id] === 'running' && item.state !== 'running')
    previousStatesRef.current = Object.fromEntries(items.map((item) => [item.id, item.state]))
    if (stopped.length === 0) return
    showBanner(t('containerStopped', { names: stopped.map((item) => item.name).join(', ') }))
  }

  function applyResourceSnapshot(snapshot: ResourceSnapshot) {
    if (snapshot.kind === 'images') setImages(snapshot.items)
    if (snapshot.kind === 'volumes') setVolumes(snapshot.items)
    if (snapshot.kind === 'networks') setNetworks(snapshot.items)
    if (snapshot.kind === 'compose') setProjects(snapshot.items)
    if (snapshot.kind === 'summary') setSummaries(snapshot.items)
    if (snapshot.kind === 'journal') setAuditItems(snapshot.items)
    if (snapshot.kind === 'settings') setSettings(snapshot.info)
  }

  async function refreshResources() {
    const requestId = ++resourcesRequestRef.current
    const requestView = viewRef.current
    const requestHostId = activeHostIdRef.current
    setIsResourcesLoading(true)
    try {
      const snapshot = await loadWorkspaceResources({ view: requestView, hostId: requestHostId })
      if (!isCurrentResourceRequest(requestId, requestView, requestHostId)) return
      applyResourceSnapshot(snapshot)
    } catch (error) {
      if (!isCurrentResourceRequest(requestId, requestView, requestHostId)) return
      showBanner(displayError(error))
    } finally {
      setIsResourcesLoading(false)
    }
  }

  function isCurrentResourceRequest(requestId: number, requestView: WorkspaceView, requestHostId: string | null) {
    return (
      requestId === resourcesRequestRef.current &&
      viewRef.current === requestView &&
      activeHostIdRef.current === requestHostId
    )
  }

  function handleOpenAppView(nextView: WorkspaceView) {
    setView(nextView)
    setIsSidebarOpen(false)
  }

  async function handleSaveHost(input: HostInput) {
    const saved = await saveHost(input)
    await refreshHosts()
    setEditingHost(undefined)
    await handleSelectHost(saved)
  }

  async function handleExportSettings() {
    setIsSettingsBusy(true)
    try {
      const path = await exportSettings()
      showBanner(t('settingsSaved', { path }), 'info')
    } catch (error) {
      showBanner(displayError(error))
    } finally {
      setIsSettingsBusy(false)
    }
  }

  async function handleImportSettings(content: string, replace: boolean) {
    setPendingImport({ content, replace })
  }

  async function applyImportedSettings(content: string, replace: boolean) {
    setIsSettingsBusy(true)
    try {
      const nextHosts = await importSettings(content, replace)
      setHosts(nextHosts)
      setPendingImport(null)
      if (activeHost && !nextHosts.some((host) => host.id === activeHost.id)) {
        setActiveHost(null)
        setContainers([])
        setSelected(null)
      }
      setSettings(await settingsInfo())
      showBanner(t('importedHosts', { count: nextHosts.length }), 'info')
    } catch (error) {
      showBanner(displayError(error))
    } finally {
      setIsSettingsBusy(false)
    }
  }

  async function handleImportSsh() {
    try {
      const imported = await importSshConfig()
      if (imported.length === 0) {
        showBanner(t('noSshHosts'), 'info')
        return
      }
      await runSequentially(imported, async (item) => {
        await saveHost({
          name: item.name,
          hostname: item.hostname,
          port: item.port,
          username: item.username,
          authMethod: item.keyPath ? 'key' : 'password',
          keyPath: item.keyPath,
          proxyJump: item.proxyJump,
        })
      })
      await refreshHosts()
      showBanner(t('importedHosts', { count: imported.length }), 'info')
    } catch (error) {
      showBanner(displayError(error))
    }
  }

  async function handleSelectHost(host: Host) {
    const requestId = ++hostRequestRef.current
    await stopActiveLogStream()
    if (requestId !== hostRequestRef.current) return
    setActiveHost(host)
    activeHostIdRef.current = host.id
    setSelected(null)
    setSelectedIds([])
    setDetails(null)
    setLogLines([])
    setContainers([])
    setStatsById({})
    setExecResult(null)
    setImages([])
    setVolumes([])
    setNetworks([])
    setProjects([])
    setComposeLogText('')
    setIsSidebarOpen(false)
    previousStatesRef.current = {}
    if (connections[host.id]) {
      await refreshContainers(host.id)
      return
    }
    setConnectingHostId(host.id)
    try {
      const info = await connectHost({ hostId: host.id })
      if (requestId !== hostRequestRef.current) return
      setConnections((current) => ({ ...current, [host.id]: info }))
      setBanner('')
      if (requestId === hostRequestRef.current) setConnectingHostId(null)
      await refreshContainers(host.id)
    } catch (error) {
      if (requestId !== hostRequestRef.current) return
      const message = errorMessage(error)
      showBanner(translateError(message))
      if (shouldAskSecret(host, message)) setSecretHost(host)
    } finally {
      if (requestId === hostRequestRef.current) setConnectingHostId(null)
    }
  }

  async function handleConnect(secret: { password?: string; keyPassphrase?: string; rememberDays?: number }) {
    if (!secretHost) return
    const requestId = ++hostRequestRef.current
    setConnectingHostId(secretHost.id)
    try {
      const info = await connectHost({ hostId: secretHost.id, ...secret })
      if (requestId !== hostRequestRef.current) return
      setConnections((current) => ({ ...current, [secretHost.id]: info }))
      setSecretHost(null)
      setBanner('')
      if (requestId === hostRequestRef.current) setConnectingHostId(null)
      await refreshContainers(secretHost.id)
    } catch (error) {
      if (requestId !== hostRequestRef.current) throw error
      showBanner(displayError(error))
      throw error
    } finally {
      if (requestId === hostRequestRef.current) setConnectingHostId(null)
    }
  }

  async function handleDisconnect() {
    if (!activeHost) return
    const hostId = activeHost.id
    try {
      await stopFollowing()
      await disconnectHost(hostId)
      setConnections((current) => {
        const next = { ...current }
        delete next[hostId]
        return next
      })
      setContainers([])
      setStatsById({})
      setSelected(null)
      setSelectedIds([])
      setLogLines([])
    } catch (error) {
      showBanner(displayError(error))
    }
  }

  function cancelDetailClose() {
    if (detailCloseTimerRef.current !== null) {
      window.clearTimeout(detailCloseTimerRef.current)
      detailCloseTimerRef.current = null
    }
    setIsDetailClosing(false)
  }

  function handleCloseDetail() {
    if (!selected || isDetailClosing) return
    void stopFollowing()
    const durationMs = getMotionDuration(DETAIL_MOTION_MS)
    if (durationMs === 0) {
      setSelected(null)
      return
    }
    setIsDetailClosing(true)
    detailCloseTimerRef.current = window.setTimeout(() => {
      setSelected(null)
      setIsDetailClosing(false)
      detailCloseTimerRef.current = null
    }, durationMs)
  }

  async function handleSelectContainer(container: ContainerInfo) {
    if (!activeHost) return
    const requestId = ++inspectRequestRef.current
    const hostId = activeHost.id
    cancelDetailClose()
    await stopFollowing()
    if (requestId !== inspectRequestRef.current) return
    setSelected(container)
    selectedIdRef.current = container.id
    setTab('overview')
    setLogLines([])
    setExecResult(null)
    setDetails(null)
    setIsDetailsLoading(true)
    try {
      const nextDetails = await inspectContainer(hostId, container.id)
      if (requestId !== inspectRequestRef.current || selectedIdRef.current !== container.id) return
      setDetails(nextDetails)
    } catch (error) {
      if (requestId !== inspectRequestRef.current) return
      showBanner(displayError(error))
    } finally {
      setIsDetailsLoading(false)
    }
  }

  async function handleAction(action: ContainerAction) {
    if (!selected) return
    await handleRowAction(selected, action)
  }

  async function handleRowAction(container: ContainerInfo, action: ContainerAction) {
    if (!activeHost) return
    if (action === 'remove') {
      setPendingRemove(container)
      return
    }
    try {
      await runContainerAction(activeHost.id, container.id, action)
      await refreshContainers(activeHost.id)
      if (selected?.id === container.id) setDetails(await inspectContainer(activeHost.id, container.id))
    } catch (error) {
      showBanner(displayError(error))
    }
  }

  async function handleOpenContainerTab(container: ContainerInfo, nextTab: DetailTab) {
    if (selected?.id !== container.id) await handleSelectContainer(container)
    setTab(nextTab)
  }

  async function confirmRemove() {
    if (!activeHost || !pendingRemove) return
    try {
      await runContainerAction(activeHost.id, pendingRemove.id, 'remove', pendingRemove.state === 'running')
      setPendingRemove(null)
      setSelected(null)
      await refreshContainers(activeHost.id)
    } catch (error) {
      showBanner(displayError(error))
    }
  }

  async function handleBulk(action: 'start' | 'stop' | 'restart' | 'remove') {
    if (!activeHost || selectedIds.length === 0) return
    if (action === 'remove') {
      setPendingBulkRemove(true)
      return
    }
    await runBulk(action)
  }

  async function runBulk(action: 'start' | 'stop' | 'restart' | 'remove') {
    if (!activeHost) return
    try {
      const containersById = new Map(containers.map((item) => [item.id, item]))
      await runSequentially(selectedIds, async (containerId) => {
        const container = containersById.get(containerId)
        await runContainerAction(activeHost.id, containerId, action, action === 'remove' && container?.state === 'running')
      })
      setSelectedIds([])
      setPendingBulkRemove(false)
      await refreshContainers(activeHost.id)
    } catch (error) {
      showBanner(displayError(error))
    }
  }

  async function handleRefreshLogs() {
    if (!activeHost || !selected) return
    const requestId = ++logsRequestRef.current
    const hostId = activeHost.id
    const containerId = selected.id
    setIsLogsLoading(true)
    try {
      const snapshot = await fetchLogs(hostId, containerId)
      if (requestId !== logsRequestRef.current || selectedIdRef.current !== containerId) return
      setLogLines(splitLogLines(snapshot))
    } catch (error) {
      if (requestId !== logsRequestRef.current) return
      showBanner(displayError(error))
    } finally {
      if (requestId === logsRequestRef.current) setIsLogsLoading(false)
    }
  }

  async function handleToggleFollow() {
    if (!activeHost || !selected) return
    if (isFollowingRef.current) {
      await stopFollowing()
      return
    }
    if (isFollowBusyRef.current) return
    const requestId = ++followRequestRef.current
    const hostId = activeHost.id
    const containerId = selected.id
    isFollowBusyRef.current = true
    setLogLines([])
    isFollowingRef.current = true
    setIsFollowing(true)
    try {
      await startLogStream(hostId, containerId)
      if (requestId !== followRequestRef.current || !isFollowingRef.current) {
        await stopLogStream(hostId, containerId)
      }
    } catch (error) {
      if (requestId !== followRequestRef.current) return
      isFollowingRef.current = false
      setIsFollowing(false)
      showBanner(displayError(error))
    } finally {
      if (requestId === followRequestRef.current) isFollowBusyRef.current = false
    }
  }

  async function stopFollowing() {
    await stopActiveLogStream()
  }

  async function stopActiveLogStream() {
    followRequestRef.current += 1
    isFollowingRef.current = false
    setIsFollowing(false)
    const hostId = activeHostIdRef.current
    const containerId = selectedIdRef.current
    if (!hostId || !containerId) return
    try {
      await stopLogStream(hostId, containerId)
    } catch {
      // Поток мог уже завершиться на сервере.
    }
  }

  async function handleExportLogs(content: string) {
    if (!selected) return
    setIsExporting(true)
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-')
      const path = await exportLogs(`${selected.name}-${stamp}.log`, content)
      showBanner(t('logsSaved', { path }), 'info')
    } catch (error) {
      showBanner(displayError(error))
    } finally {
      setIsExporting(false)
    }
  }

  async function handleExec(command: string) {
    if (isDangerousCommand(command)) {
      setPendingDangerous(command)
      return
    }
    await runExec(command)
  }

  async function runExec(command: string) {
    if (!activeHost || !selected) return
    setIsExecBusy(true)
    try {
      setExecResult(await execCommand(activeHost.id, selected.id, command))
      setPendingDangerous(null)
    } catch (error) {
      showBanner(displayError(error))
    } finally {
      setIsExecBusy(false)
    }
  }

  async function handleDeleteHost() {
    if (!pendingDeleteHost) return
    try {
      await deleteHost(pendingDeleteHost.id)
      if (activeHost?.id === pendingDeleteHost.id) {
        setActiveHost(null)
        activeHostIdRef.current = null
        setContainers([])
        setStatsById({})
        setSelected(null)
        setLogLines([])
      }
      setPendingDeleteHost(null)
      await refreshHosts()
    } catch (error) {
      showBanner(displayError(error))
    }
  }

  async function handleForget(host: Host) {
    try {
      await forgetSecret(host.id)
      showBanner(t('passwordForgotten', { name: host.name }), 'info')
    } catch (error) {
      showBanner(displayError(error))
    }
  }

  async function handlePull(image: string) {
    if (!activeHost) return
    try {
      await pullImage(activeHost.id, image)
      await refreshResources()
    } catch (error) {
      showBanner(displayError(error))
    }
  }

  async function confirmResource() {
    if (!activeHost || !pendingResource) return
    try {
      if (pendingResource.kind === 'image') await removeImage(activeHost.id, pendingResource.name)
      if (pendingResource.kind === 'volume') await removeVolume(activeHost.id, pendingResource.name)
      if (pendingResource.kind === 'compose-down') await composeAction(activeHost.id, pendingResource.name, 'down')
      if (pendingResource.kind === 'compose-stop') await composeAction(activeHost.id, pendingResource.name, 'stop')
      if (pendingResource.kind === 'compose-restart') await composeAction(activeHost.id, pendingResource.name, 'restart')
      setPendingResource(null)
      await refreshResources()
    } catch (error) {
      showBanner(displayError(error))
    }
  }

  async function handleComposeAction(project: string, action: ComposeAction) {
    if (!activeHost) return
    if (action === 'down') {
      setPendingResource({ kind: 'compose-down', name: project })
      return
    }
    if (action === 'stop') {
      setPendingResource({ kind: 'compose-stop', name: project })
      return
    }
    if (action === 'restart') {
      setPendingResource({ kind: 'compose-restart', name: project })
      return
    }
    try {
      await composeAction(activeHost.id, project, action)
      await refreshResources()
    } catch (error) {
      showBanner(displayError(error))
    }
  }

  async function handleComposeLogs(project: string) {
    if (!activeHost) return
    const hostId = activeHost.id
    try {
      const snapshot = await composeLogs(hostId, project)
      if (activeHostIdRef.current !== hostId) return
      const stdout = snapshot.stdout.trimEnd()
      const stderr = snapshot.stderr.trimEnd()
      setComposeLogText([stdout, stderr].filter(Boolean).join('\n'))
    } catch (error) {
      showBanner(displayError(error))
    }
  }

  useEffect(() => {
    if (tab !== 'logs' || !selected || logLinesLengthRef.current > 0 || isFollowing || !activeHost) {
      if (tab !== 'logs' || logLinesLengthRef.current > 0) setIsLogsLoading(false)
      return
    }
    let isCancelled = false
    setIsLogsLoading(true)
    void fetchLogs(activeHost.id, selected.id)
      .then((snapshot) => {
        if (!isCancelled) setLogLines(splitLogLines(snapshot))
      })
      .catch((error: unknown) => {
        if (!isCancelled) showBanner(displayError(error))
      })
      .finally(() => {
        if (!isCancelled) setIsLogsLoading(false)
      })
    return () => {
      isCancelled = true
    }
  }, [tab, selected?.id, activeHost?.id, isFollowing])

  useEffect(() => {
    if (!activeHost || !connections[activeHost.id]) return
    const hostId = activeHost.id
    const timer = window.setInterval(() => {
      void refreshContainers(hostId, true)
    }, REFRESH_INTERVAL_MS)
    return () => {
      window.clearInterval(timer)
    }
  }, [activeHost?.id, connections])

  async function refreshDiskUsage(hostId: string) {
    try {
      const usage = await hostDiskUsage(hostId)
      if (activeHostIdRef.current !== hostId) return
      setDiskByHost((current) => ({ ...current, [hostId]: usage }))
    } catch {
      // Диск не должен ломать основной экран контейнеров.
    }
  }

  useEffect(() => {
    if (!activeHost || !connections[activeHost.id]) return
    const hostId = activeHost.id
    let isCancelled = false
    async function loadDiskUsage() {
      try {
        const usage = await hostDiskUsage(hostId)
        if (isCancelled || activeHostIdRef.current !== hostId) return
        setDiskByHost((current) => ({ ...current, [hostId]: usage }))
      } catch {
        // Диск не должен ломать основной экран контейнеров.
      }
    }
    void loadDiskUsage()
    const timer = window.setInterval(() => {
      void loadDiskUsage()
    }, DISK_REFRESH_INTERVAL_MS)
    return () => {
      isCancelled = true
      window.clearInterval(timer)
    }
  }, [activeHost?.id, connections])

  useEffect(() => {
    if (!activeHost || !activeConnection || (activeConnection.cpuCount ?? 0) > 0) return
    const hostId = activeHost.id
    let isCancelled = false
    void hostCpuCount(hostId)
      .then((cpuCount) => {
        if (isCancelled || cpuCount <= 0) return
        setConnections((current) => {
          const info = current[hostId]
          if (!info) return current
          return { ...current, [hostId]: { ...info, cpuCount } }
        })
      })
      .catch(() => undefined)
    return () => {
      isCancelled = true
    }
  }, [activeHost?.id, activeConnection?.cpuCount])

  useEffect(() => {
    if (view === 'containers' || view === 'resources' || view === 'shell') return
    let isCancelled = false
    const requestView = view
    const requestHostId = activeHost?.id ?? null
    setIsResourcesLoading(true)
    void loadWorkspaceResources({ view: requestView, hostId: requestHostId })
      .then((snapshot) => {
        if (isCancelled) return
        applyResourceSnapshot(snapshot)
      })
      .catch((error: unknown) => {
        if (isCancelled) return
        showBanner(displayError(error))
      })
      .finally(() => {
        if (isCancelled) return
        setIsResourcesLoading(false)
      })
    return () => {
      isCancelled = true
    }
  }, [view, activeHost?.id])

  return {
    hosts,
    setHosts,
    activeHost,
    setActiveHost,
    connections,
    setConnections,
    containers,
    setContainers,
    statsById,
    setStatsById,
    diskByHost,
    setDiskByHost,
    historyByHost,
    setHistoryByHost,
    statsWindow,
    setStatsWindow,
    selected,
    setSelected,
    isDetailClosing,
    setIsDetailClosing,
    selectedIds,
    setSelectedIds,
    details,
    setDetails,
    query,
    setQuery,
    filter,
    setFilter,
    tab,
    setTab,
    view,
    setView,
    groupFilter,
    setGroupFilter,
    logLines,
    setLogLines,
    isFollowing,
    setIsFollowing,
    execResult,
    setExecResult,
    banner,
    setBanner,
    bannerTone,
    setBannerTone,
    isSidebarOpen,
    setIsSidebarOpen,
    isHostsLoading,
    setIsHostsLoading,
    isContainersLoading,
    setIsContainersLoading,
    isDetailsLoading,
    setIsDetailsLoading,
    connectingHostId,
    setConnectingHostId,
    isLogsLoading,
    setIsLogsLoading,
    isExporting,
    setIsExporting,
    isExecBusy,
    setIsExecBusy,
    isResourcesLoading,
    setIsResourcesLoading,
    editingHost,
    setEditingHost,
    secretHost,
    setSecretHost,
    pendingDeleteHost,
    setPendingDeleteHost,
    pendingRemove,
    setPendingRemove,
    pendingBulkRemove,
    setPendingBulkRemove,
    pendingDangerous,
    setPendingDangerous,
    pendingResource,
    setPendingResource,
    images,
    setImages,
    volumes,
    setVolumes,
    networks,
    setNetworks,
    projects,
    setProjects,
    composeLogText,
    setComposeLogText,
    summaries,
    setSummaries,
    auditItems,
    setAuditItems,
    settings,
    setSettings,
    appVersion,
    setAppVersion,
    isSettingsBusy,
    setIsSettingsBusy,
    pendingImport,
    setPendingImport,
    refreshHosts,
    showBanner,
    refreshContainers,
    notifyStoppedContainers,
    refreshResources,
    isCurrentResourceRequest,
    handleOpenAppView,
    handleSaveHost,
    handleExportSettings,
    handleImportSettings,
    applyImportedSettings,
    handleImportSsh,
    handleSelectHost,
    handleConnect,
    handleDisconnect,
    cancelDetailClose,
    handleCloseDetail,
    handleSelectContainer,
    handleAction,
    handleRowAction,
    handleOpenContainerTab,
    confirmRemove,
    handleBulk,
    runBulk,
    handleRefreshLogs,
    handleToggleFollow,
    stopFollowing,
    stopActiveLogStream,
    handleExportLogs,
    handleExec,
    runExec,
    handleDeleteHost,
    handleForget,
    handlePull,
    confirmResource,
    handleComposeAction,
    handleComposeLogs,
    connectedHostIds,
    hostGroups,
    activeConnection,
  }
}
