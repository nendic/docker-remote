import { Download, HardDrive, Layers, Network, RefreshCw, Server } from 'lucide-react'
import { FormEvent, useMemo, useState } from 'react'
import { pluralCount, viewLabel } from '../i18n'
import { useI18n } from '../preferences-context'
import { Icon } from './icon'
import { TableSkeleton } from './skeleton'
import type { ComposeAction, ComposeProject, ImageInfo, NetworkInfo, VolumeInfo, WorkspaceView } from '../types'
import { composeTone } from '../compose-tone'
import { ResourceViews } from './resource-views'
import { SearchField } from './search-field'

interface ResourceBoardProps {
  view: WorkspaceView
  images: ImageInfo[]
  volumes: VolumeInfo[]
  networks: NetworkInfo[]
  projects: ComposeProject[]
  composeLogs: string
  isLoading: boolean
  onRefresh: () => void
  onPull: (image: string) => Promise<void>
  onRemoveImage: (image: string) => void
  onRemoveVolume: (name: string) => void
  onComposeAction: (project: string, action: ComposeAction) => void
  onComposeLogs: (project: string) => void
}

export function ResourceBoard({
  view,
  images,
  volumes,
  networks,
  projects,
  composeLogs,
  isLoading,
  onRefresh,
  onPull,
  onRemoveImage,
  onRemoveVolume,
  onComposeAction,
  onComposeLogs,
}: ResourceBoardProps) {
  const { t } = useI18n()
  const [imageName, setImageName] = useState('')
  const [query, setQuery] = useState('')
  const rowCount = countRows(view, images, volumes, networks, projects)
  const showSkeleton = isLoading && rowCount === 0
  const needle = query.trim().toLowerCase()
  const visibleImages = useMemo(
    () => images.filter((image) => `${image.repository}:${image.tag} ${image.id}`.toLowerCase().includes(needle)),
    [images, needle],
  )
  const visibleVolumes = useMemo(
    () =>
      volumes.filter((volume) =>
        `${volume.name} ${volume.driver} ${volume.mountpoint} ${volume.size}`.toLowerCase().includes(needle),
      ),
    [volumes, needle],
  )
  const visibleNetworks = useMemo(
    () => networks.filter((network) => `${network.name} ${network.driver} ${network.scope}`.toLowerCase().includes(needle)),
    [networks, needle],
  )
  const visibleProjects = useMemo(
    () => projects.filter((project) => `${project.name} ${project.status} ${project.configFiles}`.toLowerCase().includes(needle)),
    [projects, needle],
  )

  async function handlePull(event: FormEvent) {
    event.preventDefault()
    if (!imageName.trim()) return
    await onPull(imageName.trim())
    setImageName('')
  }

  const title = viewLabel(view)

  return (
    <section className={`board ${isLoading && rowCount > 0 ? 'is-refreshing' : ''}`} aria-busy={isLoading}>
      <div className="kpi-grid resource-kpi">
        <article className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">
              <Icon icon={iconForView(view)} />
              {title}
            </span>
          </div>
          <strong>{rowCount}</strong>
          <small>{subtitleForView(view, images, volumes, networks, projects, t)}</small>
        </article>
      </div>
      <div className="toolbar">
        <SearchField
          value={query}
          placeholder={`${t('searchResources', { title: title.toLowerCase() })}…`}
          ariaLabel={t('searchResources', { title })}
          hiddenLabel={t('search')}
          onChange={setQuery}
        />
        {view === 'images' ? (
          <form className="inline-form" onSubmit={handlePull}>
            <label className="search-label">
              <span className="sr-only">{t('image')}</span>
              <input
                value={imageName}
                onChange={(event) => setImageName(event.target.value)}
                placeholder="nginx:latest…"
                aria-label={t('imageToPull')}
              />
            </label>
            <button type="submit" className="primary small">
              <Icon icon={Download} />
              {t('download')}
            </button>
          </form>
        ) : null}
        <button type="button" className="ghost refresh-btn" onClick={onRefresh} disabled={isLoading}>
          <span className={isLoading ? 'spin' : undefined}>
            <Icon icon={RefreshCw} />
          </span>
          {isLoading ? t('refreshing') : t('refresh')}
        </button>
      </div>
      {showSkeleton ? <TableSkeleton columns={skeletonColumns(view)} /> : null}
      {!showSkeleton ? (
        <ResourceViews
          view={view}
          images={visibleImages}
          volumes={visibleVolumes}
          networks={visibleNetworks}
          projects={visibleProjects}
          composeLogs={composeLogs}
          onRemoveImage={onRemoveImage}
          onRemoveVolume={onRemoveVolume}
          onComposeAction={onComposeAction}
          onComposeLogs={onComposeLogs}
        />
      ) : null}
    </section>
  )
}

function countRows(
  view: WorkspaceView,
  images: ImageInfo[],
  volumes: VolumeInfo[],
  networks: NetworkInfo[],
  projects: ComposeProject[],
): number {
  if (view === 'images') return images.length
  if (view === 'volumes') return volumes.length
  if (view === 'networks') return networks.length
  if (view === 'compose') return projects.length
  return 0
}

function iconForView(view: WorkspaceView) {
  if (view === 'volumes') return HardDrive
  if (view === 'networks') return Network
  if (view === 'compose') return Server
  return Layers
}

function subtitleForView(
  view: WorkspaceView,
  images: ImageInfo[],
  volumes: VolumeInfo[],
  networks: NetworkInfo[],
  projects: ComposeProject[],
  t: ReturnType<typeof useI18n>['t'],
): string {
  if (view === 'images') {
    return pluralCount(images.length, { one: 'localImages', few: 'localImagesFew', many: 'localImagesMany' })
  }
  if (view === 'volumes') {
    return t('volumesOnServer', {
      count: pluralCount(volumes.length, { one: 'volumeOne', few: 'volumeFew', many: 'volumeMany' }),
    })
  }
  if (view === 'networks') {
    return t('dockerNetworks', {
      count: pluralCount(networks.length, { one: 'networkOne', few: 'networkFew', many: 'networkMany' }),
    })
  }
  if (view === 'compose') {
    const running = projects.filter((project) => composeTone(project.status) === 'running').length
    return t('runningCount', { count: running })
  }
  return ''
}

function skeletonColumns(view: WorkspaceView): number {
  if (view === 'networks') return 3
  if (view === 'images' || view === 'compose') return 5
  return 4
}
