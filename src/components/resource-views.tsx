import { Layers, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { composeTone } from '../compose-tone'
import { formatCreated } from '../display-utils'
import { useI18n } from '../preferences-context'
import type { ComposeAction, ComposeProject, ImageInfo, NetworkInfo, VolumeInfo, WorkspaceView } from '../types'
import { AnsiText } from './ansi-text'
import { Icon } from './icon'

interface ResourceViewsProps {
  view: WorkspaceView
  images: ImageInfo[]
  volumes: VolumeInfo[]
  networks: NetworkInfo[]
  projects: ComposeProject[]
  composeLogs: string
  onRemoveImage: (image: string) => void
  onRemoveVolume: (name: string) => void
  onComposeAction: (project: string, action: ComposeAction) => void
  onComposeLogs: (project: string) => void
}

export function ResourceViews({
  view,
  images,
  volumes,
  networks,
  projects,
  composeLogs,
  onRemoveImage,
  onRemoveVolume,
  onComposeAction,
  onComposeLogs,
}: ResourceViewsProps) {
  const { t } = useI18n()
  if (view === 'images') {
    return (
      <ResourceTable
        headers={[t('imageCol'), t('tag'), t('size'), t('created'), '']}
        emptyLabel={t('imagesNotFound')}
        rows={images.map((image) => ({
          key: `${image.id}:${image.repository}:${image.tag}`,
          cells: [
            image.repository,
            image.tag,
            image.size,
            formatCreated(image.created),
            <button
              key={image.id}
              type="button"
              className="icon-btn danger"
              title={t('delete')}
              aria-label={t('deleteNamed', { name: `${image.repository}:${image.tag}` })}
              onClick={() => onRemoveImage(imageDeleteRef(image))}
            >
              <Icon icon={Trash2} />
            </button>,
          ],
        }))}
      />
    )
  }
  if (view === 'volumes') {
    return (
      <ResourceTable
        headers={[t('volume'), t('driver'), t('size'), t('path'), '']}
        emptyLabel={t('volumesNotFound')}
        rows={volumes.map((volume) => ({
          key: volume.name,
          cells: [
            volume.name,
            volume.driver,
            volume.size || '—',
            volume.mountpoint || '—',
            <button
              key={volume.name}
              type="button"
              className="icon-btn danger"
              title={t('delete')}
              aria-label={t('deleteNamed', { name: volume.name })}
              onClick={() => onRemoveVolume(volume.name)}
            >
              <Icon icon={Trash2} />
            </button>,
          ],
        }))}
      />
    )
  }
  if (view === 'networks') {
    return (
      <ResourceTable
        headers={[t('networkCol'), t('driver'), t('scope')]}
        emptyLabel={t('networksNotFound')}
        rows={networks.map((network) => ({
          key: network.id || network.name,
          cells: [network.name, network.driver, network.scope],
        }))}
      />
    )
  }
  if (view !== 'compose') return null
  return (
    <>
      <ResourceTable
        headers={[t('project'), t('status'), t('files'), '']}
        emptyLabel={t('composeNotFound')}
        rows={projects.map((project) => ({
          key: project.name,
          cells: [
            project.name,
            <span key={`${project.name}-status`} className={`badge ${composeTone(project.status)}`}>
              <i className="badge-dot" aria-hidden="true" />
              {project.status}
            </span>,
            project.configFiles || '—',
            <div key={project.name} className="row-actions compose-actions">
              <button type="button" className="primary small" onClick={() => onComposeAction(project.name, 'up')}>
                {t('start')}
              </button>
              <button type="button" className="ghost small" onClick={() => onComposeAction(project.name, 'restart')}>
                {t('restart')}
              </button>
              <button type="button" className="ghost small" onClick={() => onComposeLogs(project.name)}>
                {t('logs')}
              </button>
              <button type="button" className="ghost small" onClick={() => onComposeAction(project.name, 'stop')}>
                {t('stopShort')}
              </button>
              <button type="button" className="ghost small danger" onClick={() => onComposeAction(project.name, 'down')}>
                {t('composeDown')}
              </button>
            </div>,
          ],
        }))}
      />
      {composeLogs ? <ComposeLogView text={composeLogs} /> : null}
    </>
  )
}

interface ResourceTableRow {
  key: string
  cells: Array<string | ReactNode>
}

function ResourceTable({
  headers,
  rows,
  emptyLabel,
}: {
  headers: string[]
  rows: ResourceTableRow[]
  emptyLabel: string
}) {
  if (rows.length === 0) {
    return (
      <div className="empty-state">
        <Icon icon={Layers} size={22} />
        <p className="empty">{emptyLabel}</p>
      </div>
    )
  }
  return (
    <div className="table-wrap">
      <table className="data-table resource-table">
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header || 'actions'}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              {row.cells.map((cell, cellIndex) => (
                <td key={headers[cellIndex] || `cell-${cellIndex}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function imageDeleteRef(image: ImageInfo): string {
  if (!image.repository || image.repository === '<none>' || !image.tag || image.tag === '<none>') return image.id
  return `${image.repository}:${image.tag}`
}

function ComposeLogView({ text }: { text: string }) {
  const seen = new Map<string, number>()
  return (
    <pre className="logs compose-logs">
      {text.split('\n').map((line) => {
        const visible = line.replace(/\r$/, '').split('\r').pop() ?? ''
        const count = seen.get(visible) ?? 0
        seen.set(visible, count + 1)
        return (
          <span key={`${visible}|${count}`}>
            <AnsiText text={visible} />
            {'\n'}
          </span>
        )
      })}
    </pre>
  )
}
