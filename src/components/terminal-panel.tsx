import { useEffect, useRef } from 'react'
import { FitAddon } from '@xterm/addon-fit'
import { Terminal } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { onTerminalData, resizeTerminal, startHostTerminal, startTerminal, stopTerminal, writeTerminal } from '../api'
import { displayError } from '../error-i18n'
import { useI18n } from '../preferences-context'

interface TerminalPanelProps {
  hostId: string
  containerId?: string
  isActive: boolean
  ariaLabel: string
}

export function TerminalPanel({ hostId, containerId, isActive, ariaLabel }: TerminalPanelProps) {
  const { theme } = useI18n()
  const rootRef = useRef<HTMLDivElement>(null)
  const sessionRef = useRef<string | null>(null)

  useEffect(() => {
    if (!isActive || !rootRef.current) return
    const term = new Terminal({
      convertEol: true,
      fontFamily: 'Cascadia Code, Ubuntu Mono, Consolas, monospace',
      fontSize: 13,
      theme: theme === 'light' ? { background: '#eef2f5', foreground: '#1b2228' } : { background: '#141a20', foreground: '#edf1f4' },
    })
    const fit = new FitAddon()
    term.loadAddon(fit)
    term.open(rootRef.current)
    fit.fit()
    let unlisten: (() => void) | undefined
    let isCancelled = false
    const startTimer = window.setTimeout(() => {
      void openSession()
    }, 0)

    async function openSession() {
      try {
        const sessionId = containerId ? await startTerminal(hostId, containerId) : await startHostTerminal(hostId)
        if (isCancelled) {
          await stopTerminal(sessionId)
          return
        }
        sessionRef.current = sessionId
        const stopListen = await onTerminalData((chunk) => {
          if (chunk.sessionId === sessionId) term.write(chunk.data)
        })
        if (isCancelled) {
          stopListen()
          await stopTerminal(sessionId)
          return
        }
        unlisten = stopListen
        term.onData((data) => {
          void writeTerminal(sessionId, data)
        })
        void resizeTerminal(sessionId, term.cols, term.rows)
        term.focus()
      } catch (error: unknown) {
        if (!isCancelled) term.writeln(displayError(error))
      }
    }

    const handleResize = () => {
      if (isCancelled || !rootRef.current) return
      const { clientWidth, clientHeight } = rootRef.current
      if (clientWidth < 20 || clientHeight < 20) return
      fit.fit()
      if (sessionRef.current) void resizeTerminal(sessionRef.current, term.cols, term.rows)
    }
    const observer = new ResizeObserver(handleResize)
    observer.observe(rootRef.current)
    window.addEventListener('resize', handleResize)

    return () => {
      isCancelled = true
      window.clearTimeout(startTimer)
      observer.disconnect()
      window.removeEventListener('resize', handleResize)
      unlisten?.()
      if (sessionRef.current) void stopTerminal(sessionRef.current)
      sessionRef.current = null
      term.dispose()
    }
  }, [hostId, containerId, isActive, theme])

  return <div ref={rootRef} className="terminal-pane" aria-label={ariaLabel} />
}
