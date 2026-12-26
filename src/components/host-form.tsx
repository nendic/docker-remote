import { KeyRound, Lock, X } from 'lucide-react'
import { FormEvent, useMemo, useState } from 'react'
import { displayError } from '../error-i18n'
import { useI18n } from '../preferences-context'
import type { AuthMethod, Host, HostInput } from '../types'
import { Icon } from './icon'
import { ModalShell } from './modal-shell'
import { SelectMenu } from './select-menu'

interface HostFormProps {
  host?: Host | null
  groups: string[]
  onCancel: () => void
  onSave: (input: HostInput) => Promise<void>
}

const defaultKeyPath = '~/.ssh/id_rsa'
const NEW_GROUP_VALUE = '__new__'

function getInitialGroupChoice(host: Host | null | undefined, groups: string[]): string {
  const current = host?.group?.trim() ?? ''
  if (!current) return ''
  if (groups.includes(current)) return current
  return NEW_GROUP_VALUE
}

export function HostForm({ host, groups = [], onCancel, onSave }: HostFormProps) {
  const { t } = useI18n()
  const [name, setName] = useState(host?.name ?? '')
  const [hostname, setHostname] = useState(host?.hostname ?? '')
  const [port, setPort] = useState(String(host?.port ?? 22))
  const [username, setUsername] = useState(host?.username ?? 'root')
  const [authMethod, setAuthMethod] = useState<AuthMethod>(host?.authMethod ?? 'key')
  const [keyPath, setKeyPath] = useState(host?.keyPath ?? defaultKeyPath)
  const [group, setGroup] = useState(host?.group ?? '')
  const [groupChoice, setGroupChoice] = useState(() => getInitialGroupChoice(host, groups))
  const [proxyJump, setProxyJump] = useState(host?.proxyJump ?? '')
  const [useSudo, setUseSudo] = useState(Boolean(host?.useSudo))
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const title = useMemo(() => {
    if (host?.id) return t('editServer')
    if (host) return t('copyServer')
    return t('newServer')
  }, [host, t])
  const hasExistingGroups = groups.length > 0
  const isCreatingGroup = !hasExistingGroups || groupChoice === NEW_GROUP_VALUE

  function handleGroupChoice(value: string) {
    setGroupChoice(value)
    if (value === NEW_GROUP_VALUE) setGroup('')
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const parsedPort = Number.parseInt(port, 10)
    if (!name.trim() || !hostname.trim() || !username.trim()) {
      setError(t('fillRequired'))
      return
    }
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      setError(t('portRange'))
      return
    }
    const selectedGroup = isCreatingGroup ? group.trim() : groupChoice.trim()
    if (hasExistingGroups && groupChoice === NEW_GROUP_VALUE && !selectedGroup) {
      setError(t('newGroupRequired'))
      return
    }
    setIsSaving(true)
    setError('')
    try {
      await onSave({
        id: host?.id || undefined,
        name: name.trim(),
        hostname: hostname.trim(),
        port: parsedPort,
        username: username.trim(),
        authMethod,
        keyPath: authMethod === 'key' ? keyPath.trim() : null,
        group: selectedGroup || null,
        proxyJump: proxyJump.trim() || null,
        useSudo,
      })
    } catch (err) {
      setError(displayError(err))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <ModalShell labelledBy="host-form-title" asForm onClose={onCancel} onSubmit={handleSubmit}>
      {(close) => (
        <>
        <header className="modal-header">
          <h2 id="host-form-title">{title}</h2>
          <button type="button" className="icon-btn" onClick={close} aria-label={t('close')}>
            <Icon icon={X} size={18} />
          </button>
        </header>
        <label>
          {t('title')}
          <input name="name" autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} placeholder="prod-api…" />
        </label>
        <div className="form-row">
          <label>
            {t('address')}
            <input name="hostname" autoComplete="off" spellCheck={false} value={hostname} onChange={(event) => setHostname(event.target.value)} placeholder="10.0.0.12…" />
          </label>
          <label className="port-field">
            {t('port')}
            <input name="port" autoComplete="off" value={port} onChange={(event) => setPort(event.target.value)} inputMode="numeric" />
          </label>
        </div>
        <label>
          {t('user')}
          <input name="username" autoComplete="off" spellCheck={false} value={username} onChange={(event) => setUsername(event.target.value)} />
        </label>
        {hasExistingGroups ? (
          <div className="form-field">
            <span>{t('group')}</span>
            <SelectMenu
              value={groupChoice}
              ariaLabel={t('group')}
              onChange={handleGroupChoice}
              options={[
                { value: '', label: t('noGroup') },
                ...groups.map((item) => ({ value: item, label: item })),
                { value: NEW_GROUP_VALUE, label: t('newGroup') },
              ]}
            />
          </div>
        ) : null}
        {isCreatingGroup ? (
          <label>
            {hasExistingGroups ? t('newGroupName') : t('group')}
            <input name="group" autoComplete="off" value={group} onChange={(event) => setGroup(event.target.value)} placeholder={t('groupPlaceholder')} />
          </label>
        ) : null}
        <label>
          ProxyJump
          <input name="proxyJump" autoComplete="off" spellCheck={false} value={proxyJump} onChange={(event) => setProxyJump(event.target.value)} placeholder="jump@10.0.0.1…" />
        </label>
        <fieldset>
          <legend>{t('login')}</legend>
          <div className="segmented">
            <button type="button" className={authMethod === 'key' ? 'active' : ''} onClick={() => setAuthMethod('key')}>
              <Icon icon={KeyRound} />
              {t('sshKey')}
            </button>
            <button
              type="button"
              className={authMethod === 'password' ? 'active' : ''}
              onClick={() => setAuthMethod('password')}
            >
              <Icon icon={Lock} />
              {t('password')}
            </button>
          </div>
        </fieldset>
        {authMethod === 'key' ? (
          <label>
            {t('keyPath')}
            <input name="keyPath" autoComplete="off" spellCheck={false} value={keyPath} onChange={(event) => setKeyPath(event.target.value)} placeholder="~/.ssh/id_rsa…" />
          </label>
        ) : (
          <p className="hint">{t('passwordHint')}</p>
        )}
        <label className="remember-row">
          <input type="checkbox" checked={useSudo} onChange={(event) => setUseSudo(event.target.checked)} />
          <span>{t('useSudo')}</span>
        </label>
        {error ? <p className="form-error">{error}</p> : null}
        <footer className="modal-actions">
          <button type="button" className="ghost" onClick={close}>
            {t('cancel')}
          </button>
          <button type="submit" className="primary" disabled={isSaving}>
            {isSaving ? t('saving') : t('save')}
          </button>
        </footer>
        </>
      )}
    </ModalShell>
  )
}
