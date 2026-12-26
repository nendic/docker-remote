import { LayoutDashboard, Menu, ScrollText, Settings } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { viewLabel } from '../i18n'
import { useI18n } from '../preferences-context'
import type { WorkspaceView } from '../types'
import { Icon } from './icon'

interface AppMenuProps {
  currentView: WorkspaceView
  onOpen: (view: WorkspaceView) => void
}

const MENU_ITEMS: Array<[WorkspaceView, typeof Settings]> = [
  ['summary', LayoutDashboard],
  ['journal', ScrollText],
  ['settings', Settings],
]

export function AppMenu({ currentView, onOpen }: AppMenuProps) {
  const { t } = useI18n()
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return
    function handlePointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false)
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [isOpen])

  function handleToggle() {
    setIsOpen((current) => !current)
  }

  function handleOpen(view: WorkspaceView) {
    setIsOpen(false)
    onOpen(view)
  }

  return (
    <div className="app-menu" ref={rootRef}>
      <button
        type="button"
        className="ghost"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls="app-menu-list"
        onClick={handleToggle}
      >
        <Icon icon={Menu} />
        {t('menu')}
      </button>
      {isOpen ? (
        <div id="app-menu-list" className="app-menu-list" role="menu">
          {MENU_ITEMS.map(([id, itemIcon]) => (
            <button
              key={id}
              type="button"
              role="menuitem"
              className={currentView === id ? 'active' : ''}
              onClick={() => handleOpen(id)}
            >
              <Icon icon={itemIcon} />
              {viewLabel(id)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
