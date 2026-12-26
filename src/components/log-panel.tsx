import { ArrowDownToLine, Download, Radio, RefreshCw, WrapText } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from './icon'
import { AnsiText } from './ansi-text'
import { SearchField } from './search-field'
import { LogSkeleton } from './skeleton'
import { filterLogLines, formatLogClock, formatLogLines, splitLogDisplay, type LogLine } from '../log-utils'
import { useI18n } from '../preferences-context'
import type { LogStreamFilter } from '../types'

interface LogPanelProps {
  lines: LogLine[]
  isLogsLoading: boolean
  isFollowing: boolean
  isExporting: boolean
  onRefreshLogs: () => void
  onToggleFollow: () => void
  onExportLogs: (content: string) => Promise<void>
}

const BOTTOM_GAP_PX = 48

/**
 * Показывает логи контейнера: поиск, поток, перенос строк и чтение длинных сообщений.
 */
export function LogPanel({
  lines,
  isLogsLoading,
  isFollowing,
  isExporting,
  onRefreshLogs,
  onToggleFollow,
  onExportLogs,
}: LogPanelProps) {
  const { t } = useI18n()
  const [query, setQuery] = useState('')
  const [streamFilter, setStreamFilter] = useState<LogStreamFilter>('all')
  const [wrapOverride, setWrapOverride] = useState<boolean | null>(null)
  const [isNarrow, setIsNarrow] = useState(false)
  const [isPinnedToBottom, setIsPinnedToBottom] = useState(true)
  const [hasUserScrolled, setHasUserScrolled] = useState(false)
  const logsRef = useRef<HTMLDivElement>(null)
  const paneRef = useRef<HTMLDivElement>(null)
  const visible = useMemo(() => filterLogLines(lines, query, streamFilter), [lines, query, streamFilter])
  const isWrapped = wrapOverride ?? isNarrow

  useEffect(() => {
    const node = paneRef.current
    if (!node) return
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? node.clientWidth
      setIsNarrow(width < 640)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!logsRef.current || query || !isPinnedToBottom) return
    logsRef.current.scrollTop = logsRef.current.scrollHeight
  }, [visible, query, isPinnedToBottom])

  function handleScroll() {
    const node = logsRef.current
    if (!node) return
    const distance = node.scrollHeight - node.scrollTop - node.clientHeight
    setHasUserScrolled(true)
    setIsPinnedToBottom(distance <= BOTTOM_GAP_PX)
  }

  function handleJumpToBottom() {
    const node = logsRef.current
    if (!node) return
    node.scrollTop = node.scrollHeight
    setIsPinnedToBottom(true)
  }

  async function handleExport() {
    await onExportLogs(formatLogLines(visible))
  }

  return (
    <div ref={paneRef} className="detail-body logs-pane">
      <LogToolbar
        query={query}
        streamFilter={streamFilter}
        isWrapped={isWrapped}
        isLogsLoading={isLogsLoading}
        isFollowing={isFollowing}
        isExporting={isExporting}
        canExport={visible.length > 0}
        onQuery={setQuery}
        onStreamFilter={setStreamFilter}
        onToggleWrap={() => setWrapOverride((current) => !(current ?? isNarrow))}
        onRefreshLogs={onRefreshLogs}
        onToggleFollow={onToggleFollow}
        onExport={() => void handleExport()}
      />
      <LogStatus
        visibleCount={visible.length}
        totalCount={lines.length}
        isFollowing={isFollowing}
        isPinnedToBottom={isPinnedToBottom || !hasUserScrolled}
        onJumpToBottom={handleJumpToBottom}
      />
      {isLogsLoading && lines.length === 0 ? (
        <LogSkeleton />
      ) : (
        <div
          ref={logsRef}
          className={`log-view ${isWrapped ? 'is-wrapped' : ''}`}
          role="log"
          aria-label={t('containerLogs')}
          aria-busy={isLogsLoading}
          aria-live={isFollowing ? 'polite' : 'off'}
          onScroll={handleScroll}
        >
          {visible.length === 0 ? (
            <p className="log-empty">{t('noLogsYet')}</p>
          ) : (
            visible.map((line) => <LogRow key={line.key} line={line} query={query} />)
          )}
        </div>
      )}
    </div>
  )
}

interface LogToolbarProps {
  query: string
  streamFilter: LogStreamFilter
  isWrapped: boolean
  isLogsLoading: boolean
  isFollowing: boolean
  isExporting: boolean
  canExport: boolean
  onQuery: (value: string) => void
  onStreamFilter: (value: LogStreamFilter) => void
  onToggleWrap: () => void
  onRefreshLogs: () => void
  onToggleFollow: () => void
  onExport: () => void
}

function LogToolbar({
  query,
  streamFilter,
  isWrapped,
  isLogsLoading,
  isFollowing,
  isExporting,
  canExport,
  onQuery,
  onStreamFilter,
  onToggleWrap,
  onRefreshLogs,
  onToggleFollow,
  onExport,
}: LogToolbarProps) {
  const { t } = useI18n()
  return (
    <div className="log-toolbar">
      <SearchField
        value={query}
        placeholder={t('searchLogsPlaceholder')}
        ariaLabel={t('searchLogs')}
        hiddenLabel={t('searchLogs')}
        onChange={onQuery}
      />
      <div className="segmented" role="group" aria-label={t('logStream')}>
        <button type="button" className={streamFilter === 'all' ? 'active' : ''} onClick={() => onStreamFilter('all')}>
          {t('all')}
        </button>
        <button
          type="button"
          className={streamFilter === 'stdout' ? 'active' : ''}
          onClick={() => onStreamFilter('stdout')}
        >
          stdout
        </button>
        <button
          type="button"
          className={streamFilter === 'stderr' ? 'active' : ''}
          onClick={() => onStreamFilter('stderr')}
        >
          stderr
        </button>
      </div>
      <div className="log-actions">
        <button type="button" className={isWrapped ? 'primary small' : 'ghost small'} aria-pressed={isWrapped} onClick={onToggleWrap}>
          <Icon icon={WrapText} />
          {t('wrap')}
        </button>
        <button type="button" className="ghost small" onClick={onRefreshLogs} disabled={isLogsLoading}>
          <Icon icon={RefreshCw} />
          {isLogsLoading ? t('reading') : t('refresh')}
        </button>
        <button type="button" className={isFollowing ? 'primary small' : 'ghost small'} onClick={onToggleFollow}>
          <Icon icon={Radio} />
          {isFollowing ? t('stopFollow') : t('follow')}
        </button>
        <button type="button" className="ghost small" onClick={onExport} disabled={isExporting || !canExport}>
          <Icon icon={Download} />
          {isExporting ? t('saving') : t('download')}
        </button>
      </div>
    </div>
  )
}

interface LogStatusProps {
  visibleCount: number
  totalCount: number
  isFollowing: boolean
  isPinnedToBottom: boolean
  onJumpToBottom: () => void
}

function LogStatus({ visibleCount, totalCount, isFollowing, isPinnedToBottom, onJumpToBottom }: LogStatusProps) {
  const { t } = useI18n()
  return (
    <div className="log-status">
      <span>
        {t('logLines', { visible: visibleCount, total: totalCount })}
        {isFollowing ? t('followOn') : ''}
      </span>
      {!isPinnedToBottom ? (
        <button type="button" className="ghost small" onClick={onJumpToBottom}>
          <Icon icon={ArrowDownToLine} />
          {t('jumpToNew')}
        </button>
      ) : null}
    </div>
  )
}

interface LogRowProps {
  line: LogLine
  query: string
}

function LogRow({ line, query }: LogRowProps) {
  const display = splitLogDisplay(line.text)
  const clock = display.timestamp ? formatLogClock(display.timestamp) : ''
  return (
    <div className={`log-line ${line.stream}`}>
      <time className="log-time" dateTime={display.timestamp || undefined} title={display.timestamp || undefined}>
        {clock || '—'}
      </time>
      <span className="log-stream">{line.stream === 'stderr' ? 'err' : 'out'}</span>
      <span className="log-message">
        <AnsiText text={display.message} query={query} />
      </span>
    </div>
  )
}
