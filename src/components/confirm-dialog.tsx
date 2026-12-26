import { useState } from 'react'
import { useI18n } from '../preferences-context'
import { ModalShell } from './modal-shell'

interface ConfirmDialogProps {
  title: string
  message: string
  confirmLabel: string
  isDanger?: boolean
  onCancel: () => void
  onConfirm: () => void | Promise<void>
}

export function ConfirmDialog({ title, message, confirmLabel, isDanger, onCancel, onConfirm }: ConfirmDialogProps) {
  const { t } = useI18n()
  const [isBusy, setIsBusy] = useState(false)

  async function handleConfirm() {
    if (isBusy) return
    setIsBusy(true)
    try {
      await onConfirm()
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <ModalShell labelledBy="confirm-dialog-title" compact onClose={onCancel}>
      {(close) => (
        <>
          <header className="modal-header">
            <h2 id="confirm-dialog-title">{title}</h2>
          </header>
          <p>{message}</p>
          <footer className="modal-actions">
            <button type="button" className="ghost" onClick={close} disabled={isBusy}>
              {t('cancel')}
            </button>
            <button
              type="button"
              className={isDanger ? 'danger-btn' : 'primary'}
              onClick={() => void handleConfirm()}
              disabled={isBusy}
            >
              {isBusy ? t('wait') : confirmLabel}
            </button>
          </footer>
        </>
      )}
    </ModalShell>
  )
}
