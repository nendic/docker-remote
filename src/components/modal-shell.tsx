import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react'
import { getMotionDuration, MODAL_MOTION_MS } from '../motion'

interface ModalShellProps {
  labelledBy: string
  compact?: boolean
  asForm?: boolean
  onClose: () => void
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void
  children: (close: () => void) => ReactNode
}

/**
 * Общая оболочка модального окна с плавным появлением и закрытием.
 */
export function ModalShell({
  labelledBy,
  compact = false,
  asForm = false,
  onClose,
  onSubmit,
  children,
}: ModalShellProps) {
  const [isClosing, setIsClosing] = useState(false)
  const closeTimerRef = useRef<number | null>(null)
  const isClosingRef = useRef(false)
  const onCloseRef = useRef(onClose)
  const dialogClassName = `modal ${compact ? 'compact' : ''} ${isClosing ? 'is-closing' : ''}`

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current)
    }
  }, [])

  function requestClose() {
    if (isClosingRef.current) return
    const durationMs = getMotionDuration(MODAL_MOTION_MS)
    if (durationMs === 0) {
      onCloseRef.current()
      return
    }
    isClosingRef.current = true
    setIsClosing(true)
    closeTimerRef.current = window.setTimeout(() => {
      onCloseRef.current()
    }, durationMs)
  }

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      requestClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
    }
  }, [])

  const dialogProps = {
    className: dialogClassName,
    role: 'dialog' as const,
    'aria-modal': true,
    'aria-labelledby': labelledBy,
  }

  return (
    <div className={`modal-backdrop ${isClosing ? 'is-closing' : ''}`} role="presentation">
      {asForm ? (
        <form {...dialogProps} onSubmit={onSubmit}>
          {children(requestClose)}
        </form>
      ) : (
        <div {...dialogProps}>{children(requestClose)}</div>
      )}
    </div>
  )
}
