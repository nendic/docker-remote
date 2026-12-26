import { Copy, KeyRound, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../preferences-context'
import type { Host } from '../types'
import { Icon } from './icon'

interface HostRowProps {
  host: Host
  isActive: boolean
  isConnected: boolean
  onSelect: (host: Host) => void
  onEdit: (host: Host) => void
  onCopy: (host: Host) => void
  onDelete: (host: Host) => void
  onForget: (host: Host) => void
}

export function HostRow({ host, isActive, isConnected, onSelect, onEdit, onCopy, onDelete, onForget }: HostRowProps) {
  const { t } = useI18n()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const rootRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!isMenuOpen) return
    function handlePointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setIsMenuOpen(false)
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsMenuOpen(false)
    }
    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [isMenuOpen])

  function handleToggleMenu() {
    setIsMenuOpen((current) => !current)
  }

  function handleAction(action: () => void) {
    setIsMenuOpen(false)
    action()
  }

  return (
    <article ref={rootRef} className={`host-card ${isActive ? 'active' : ''}`}>
      <button type="button" className="host-main" onClick={() => onSelect(host)} title={t('connectTo', { name: host.name })}>
        <span className="host-avatar-wrap">
          <span className="host-avatar" style={{ ['--avatar-tone' as string]: hostTone(host.name) }} aria-hidden="true">
            {hostInitial(host.name)}
          </span>
          <span className={`dot ${isConnected ? 'on' : ''}`} />
        </span>
        <span>
          <strong title={host.name}>{host.name}</strong>
          <small title={`${host.username}@${host.hostname}:${host.port}`}>
            {isConnected ? t('connected') : host.hostname}
            {host.group ? ` · ${host.group}` : ''}
          </small>
        </span>
      </button>
      <button
        type="button"
        className="icon-btn host-menu-btn"
        onClick={handleToggleMenu}
        aria-label={t('hostActions', { name: host.name })}
        aria-expanded={isMenuOpen}
        aria-haspopup="menu"
      >
        <Icon icon={MoreHorizontal} />
      </button>
      {isMenuOpen ? (
        <div className="host-menu" role="menu">
          {host.authMethod === 'password' ? (
            <button type="button" role="menuitem" onClick={() => handleAction(() => onForget(host))}>
              <Icon icon={KeyRound} />
              {t('forgetPassword')}
            </button>
          ) : null}
          <button type="button" role="menuitem" onClick={() => handleAction(() => onEdit(host))}>
            <Icon icon={Pencil} />
            {t('edit')}
          </button>
          <button type="button" role="menuitem" onClick={() => handleAction(() => onCopy(host))}>
            <Icon icon={Copy} />
            {t('copy')}
          </button>
          <button type="button" role="menuitem" className="danger" onClick={() => handleAction(() => onDelete(host))}>
            <Icon icon={Trash2} />
            {t('delete')}
          </button>
        </div>
      ) : null}
    </article>
  )
}

function hostInitial(name: string): string {
  const trimmed = name.trim()
  return trimmed ? trimmed[0].toUpperCase() : '?'
}

function hostTone(name: string): string {
  const tones = ['#314049', '#3a453c', '#463f34', '#3a3f4c', '#433c44']
  let hash = 0
  for (const char of name) hash = (hash + char.charCodeAt(0) * 17) % tones.length
  return tones[hash] ?? tones[0]
}
