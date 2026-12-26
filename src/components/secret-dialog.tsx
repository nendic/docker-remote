import { FormEvent, useState } from 'react'
import { displayError } from '../error-i18n'
import { useI18n } from '../preferences-context'
import type { Host } from '../types'
import { ModalShell } from './modal-shell'

interface SecretDialogProps {
  host: Host
  onCancel: () => void
  onSubmit: (secret: { password?: string; keyPassphrase?: string; rememberDays?: number }) => Promise<void>
}

const DEFAULT_REMEMBER_DAYS = 7
const MIN_REMEMBER_DAYS = 1
const MAX_REMEMBER_DAYS = 90

export function SecretDialog({ host, onCancel, onSubmit }: SecretDialogProps) {
  const { t } = useI18n()
  const [value, setValue] = useState('')
  const [remember, setRemember] = useState(false)
  const [rememberDays, setRememberDays] = useState(DEFAULT_REMEMBER_DAYS)
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const isPassword = host.authMethod === 'password'

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (isPassword && !value) {
      setError(t('enterPassword'))
      return
    }
    if (remember && (rememberDays < MIN_REMEMBER_DAYS || rememberDays > MAX_REMEMBER_DAYS)) {
      setError(t('rememberDaysRange'))
      return
    }
    setIsBusy(true)
    setError('')
    try {
      const secret = isPassword ? { password: value } : { keyPassphrase: value }
      await onSubmit(remember ? { ...secret, rememberDays } : secret)
    } catch (err) {
      setError(displayError(err))
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <ModalShell labelledBy="secret-dialog-title" compact asForm onClose={onCancel} onSubmit={handleSubmit}>
      {(close) => (
        <>
          <header className="modal-header">
            <h2 id="secret-dialog-title">{t('connectingToHost', { name: host.name })}</h2>
          </header>
          <p className="hint">
            {host.username}@{host.hostname}:{host.port}
          </p>
          <label>
            {isPassword ? t('sshPassword') : t('keyPasswordOptional')}
            <input
              type="password"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              autoComplete="current-password"
            />
          </label>
          <label className="remember-row">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
            />
            <span>{isPassword ? t('savePassword') : t('saveKeyPassword')}</span>
          </label>
          {remember ? (
            <label>
              {t('rememberDays')}
              <input
                type="number"
                min={MIN_REMEMBER_DAYS}
                max={MAX_REMEMBER_DAYS}
                value={rememberDays}
                onChange={(event) => {
                  const nextDays = Number.parseInt(event.target.value, 10)
                  if (Number.isNaN(nextDays)) return
                  setRememberDays(nextDays)
                }}
              />
            </label>
          ) : null}
          {error ? <p className="form-error">{error}</p> : null}
          <footer className="modal-actions">
            <button type="button" className="ghost" onClick={close}>
              {t('cancel')}
            </button>
            <button type="submit" className="primary" disabled={isBusy}>
              {isBusy ? t('connecting') : t('connect')}
            </button>
          </footer>
        </>
      )}
    </ModalShell>
  )
}
