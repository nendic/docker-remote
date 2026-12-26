import { FormEvent, useState } from 'react'
import { useI18n } from '../preferences-context'
import type { ExecResult } from '../types'

interface DetailExecProps {
  execResult: ExecResult | null
  isExecBusy: boolean
  onExec: (command: string) => Promise<void>
}

export function DetailExec({ execResult, isExecBusy, onExec }: DetailExecProps) {
  const { t } = useI18n()
  const [command, setCommand] = useState('ls -la')

  async function handleExec(event: FormEvent) {
    event.preventDefault()
    if (!command.trim()) return
    await onExec(command.trim())
  }

  return (
    <div className="detail-body">
      <form className="exec-form" onSubmit={handleExec}>
        <label>
          {t('command')}
          <input
            value={command}
            onChange={(event) => setCommand(event.target.value)}
            placeholder={t('commandPlaceholder')}
            spellCheck={false}
          />
        </label>
        <button type="submit" className="primary" disabled={isExecBusy}>
          {isExecBusy ? t('executing') : t('send')}
        </button>
      </form>
      <pre className="logs" aria-label={t('commandResult')}>
        {execResult
          ? `${t('exitCode', { code: execResult.exitCode })}\n${execResult.stdout}${execResult.stderr ? `\n${execResult.stderr}` : ''}`
          : t('commandResultEmpty')}
      </pre>
    </div>
  )
}
