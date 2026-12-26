import {
  Activity,
  Box,
  HardDrive,
  Layers,
  LayoutDashboard,
  Network,
  Plus,
  ScrollText,
  Server,
  Settings,
  SquareTerminal,
  Upload,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { viewLabel } from '../i18n'
import { useI18n } from '../preferences-context'
import type { Host, WorkspaceView } from '../types'
import { HostRow } from './host-row'
import { Icon } from './icon'
import { SelectMenu } from './select-menu'
import { SearchField } from './search-field'
import { HostListSkeleton } from './skeleton'

interface HostSidebarProps {
  hosts: Host[]
  activeHostId: string | null
  connectedHostIds: string[]
  groupFilter: string
  isOpen: boolean
  isLoading: boolean
  currentView: WorkspaceView
  isHostConnected: boolean
  onClose: () => void
  onSelect: (host: Host) => void
  onAdd: () => void
  onImport: () => void
  onEdit: (host: Host) => void
  onCopy: (host: Host) => void
  onDelete: (host: Host) => void
  onForget: (host: Host) => void
  onGroupFilter: (value: string) => void
  onOpenView: (view: WorkspaceView) => void
  isSettingsOpen: boolean
  appVersion: string
  onOpenSettings: () => void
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

export function HostSidebar({
  hosts,
  activeHostId,
  connectedHostIds,
  groupFilter,
  isOpen,
  isLoading,
  currentView,
  isHostConnected,
  onClose,
  onSelect,
  onAdd,
  onImport,
  onEdit,
  onCopy,
  onDelete,
  onForget,
  onGroupFilter,
  onOpenView,
  isSettingsOpen,
  appVersion,
  onOpenSettings,
}: HostSidebarProps) {
  const { t } = useI18n()
  const [query, setQuery] = useState('')
  const connectedSet = useMemo(() => new Set(connectedHostIds), [connectedHostIds])
  const groups = Array.from(new Set(hosts.map((host) => host.group).filter((value): value is string => Boolean(value))))
  const visible = hosts.filter((host) => matchesHost(host, query, groupFilter))
  const showSkeleton = isLoading && hosts.length === 0

  return (
    <>
      <button
        type="button"
        className={`sidebar-backdrop ${isOpen ? 'visible' : ''}`}
        onClick={onClose}
        aria-label={t('closeServerList')}
      />
      <aside className={`sidebar ${isOpen ? 'open' : ''}`} aria-busy={showSkeleton}>
        <div className="brand">
          <div className="brand-mark">
            <Icon icon={Server} size={22} />
          </div>
          <div>
            <strong>Docker Remote</strong>
            <span>{t('appTagline')}</span>
          </div>
        </div>
        <div className="sidebar-head">
          <div className="row-actions">
            <button type="button" className="ghost small" onClick={onImport} title={t('importFromSsh')}>
              <Icon icon={Upload} />
              {t('import')}
            </button>
            <button type="button" className="primary small" onClick={onAdd}>
              <Icon icon={Plus} />
              {t('add')}
            </button>
          </div>
        </div>
        {hosts.length > 0 ? (
          <SearchField
            value={query}
            placeholder={t('serverOrAddress')}
            ariaLabel={t('searchServers')}
            hiddenLabel={t('searchServers')}
            onChange={setQuery}
          />
        ) : null}
        {groups.length > 0 ? (
          <SelectMenu
            value={groupFilter}
            ariaLabel={t('group')}
            onChange={onGroupFilter}
            options={[
              { value: '', label: t('allGroups') },
              ...groups.map((group) => ({ value: group, label: group })),
            ]}
          />
        ) : null}
        <div className="host-list">
          {showSkeleton ? <HostListSkeleton /> : null}
          {!showSkeleton && visible.length === 0 ? (
            <div className="empty-state">
              <Icon icon={Server} size={22} />
              <p className="empty-side">{hosts.length === 0 ? t('addFirstServer') : t('nothingFound')}</p>
            </div>
          ) : null}
          {visible.map((host) => (
            <HostRow
              key={host.id}
              host={host}
              isActive={host.id === activeHostId}
              isConnected={connectedSet.has(host.id)}
              onSelect={onSelect}
              onEdit={onEdit}
              onCopy={onCopy}
              onDelete={onDelete}
              onForget={onForget}
            />
          ))}
        </div>
        {isHostConnected ? (
          <nav className="sidebar-nav" aria-label={t('resources')}>
            {RESOURCE_ITEMS.map(([id, itemIcon]) => (
              <button
                key={id}
                type="button"
                className={currentView === id ? 'active' : ''}
                onClick={() => onOpenView(id)}
              >
                <Icon icon={itemIcon} />
                {viewLabel(id)}
              </button>
            ))}
          </nav>
        ) : null}
        <div className="sidebar-footer">
          <button type="button" className={isSettingsOpen ? 'primary' : 'ghost'} onClick={onOpenSettings}>
            <Icon icon={Settings} />
            {t('settings')}
          </button>
          <p className="app-version">{t('versionLabel', { version: appVersion })}</p>
        </div>
      </aside>
    </>
  )
}

function matchesHost(host: Host, query: string, groupFilter: string): boolean {
  if (groupFilter && host.group !== groupFilter) return false
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const haystack = `${host.name} ${host.hostname} ${host.username} ${host.group ?? ''}`.toLowerCase()
  return haystack.includes(needle)
}
