import { Activity, Box, HardDrive, Layers, LayoutDashboard, Network, ScrollText, Server, SquareTerminal } from 'lucide-react'
import { viewLabel } from '../i18n'
import { useI18n } from '../preferences-context'
import type { WorkspaceView } from '../types'
import { Icon } from './icon'

interface WorkspaceNavProps {
  view: WorkspaceView
  onOpenView: (view: WorkspaceView) => void
}

const RESOURCE_ITEMS: Array<[WorkspaceView, typeof Box]> = [
  ['containers', Box],
  ['images', Layers],
  ['volumes', HardDrive],
  ['networks', Network],
  ['compose', Server],
  ['resources', Activity],
  ['shell', SquareTerminal],
  ['summary', LayoutDashboard],
  ['journal', ScrollText],
]

export function WorkspaceNav({ view, onOpenView }: WorkspaceNavProps) {
  const { t } = useI18n()
  return (
    <nav className="workspace-nav" aria-label={t('serverSections')}>
      {RESOURCE_ITEMS.map(([id, itemIcon]) => (
        <button key={id} type="button" className={view === id ? 'active' : ''} onClick={() => onOpenView(id)}>
          <Icon icon={itemIcon} />
          {viewLabel(id)}
        </button>
      ))}
    </nav>
  )
}
