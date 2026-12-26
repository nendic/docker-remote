import { stripAnsi } from './ansi'
import type { LogSnapshot, LogStreamFilter } from './types'

export interface LogLine {
  key: string
  stream: 'stdout' | 'stderr'
  text: string
  timestamp: string
}

const MAX_LOG_LINES = 2000

export function splitLogLines(snapshot: LogSnapshot): LogLine[] {
  return capLogLines(
    assignLogKeys(
      [...parseStream(snapshot.stdout, 'stdout'), ...parseStream(snapshot.stderr, 'stderr')].sort(compareLogLines),
    ),
  )
}

export function appendLogChunk(lines: LogLine[], stream: string, data: string): LogLine[] {
  const nextStream = stream === 'stderr' ? 'stderr' : 'stdout'
  return capLogLines(assignLogKeys([...lines, ...parseStream(data, nextStream)]))
}

export function filterLogLines(lines: LogLine[], query: string, streamFilter: LogStreamFilter): LogLine[] {
  const needle = query.trim().toLowerCase()
  return lines.filter((line) => {
    if (streamFilter !== 'all' && line.stream !== streamFilter) return false
    if (!needle) return true
    return stripAnsi(line.text).toLowerCase().includes(needle)
  })
}

export function formatLogLines(lines: LogLine[]): string {
  return lines.map((line) => stripAnsi(line.text)).join('\n')
}

function parseStream(text: string, stream: 'stdout' | 'stderr'): LogLine[] {
  const rawLines = text.split('\n')
  if (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') rawLines.pop()
  const lines: LogLine[] = []
  let lastTimestamp = ''
  for (const raw of rawLines) {
    const line = normalizeLogLine(raw)
    const timestamp = readTimestamp(line) || lastTimestamp
    if (readTimestamp(line)) lastTimestamp = readTimestamp(line)
    lines.push({
      key: '',
      stream,
      text: line,
      timestamp,
    })
  }
  return lines
}

function normalizeLogLine(line: string): string {
  const withoutTrailing = line.replace(/\r$/, '')
  if (!withoutTrailing.includes('\r')) return withoutTrailing
  const parts = withoutTrailing.split('\r')
  const last = parts[parts.length - 1] ?? ''
  const firstTimestamp = readTimestamp(parts[0] ?? '')
  if (firstTimestamp && !readTimestamp(last)) return `${firstTimestamp} ${last}`.trim()
  return last
}

function assignLogKeys(lines: LogLine[]): LogLine[] {
  const seen = new Map<string, number>()
  return lines.map((line) => {
    const base = `${line.stream}|${line.timestamp}|${line.text}`
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    return { ...line, key: `${base}|${count}` }
  })
}

function readTimestamp(line: string): string {
  const match = line.match(/^(\d{4}-\d{2}-\d{2}T[0-9:.+-]+Z?)/)
  return match?.[1] ?? ''
}

/**
 * Отделяет метку времени Docker от текста строки.
 */
export function splitLogDisplay(text: string): { timestamp: string; message: string } {
  const timestamp = readTimestamp(text)
  if (!timestamp || !text.startsWith(timestamp)) return { timestamp: '', message: text }
  return { timestamp, message: text.slice(timestamp.length).replace(/^\s/, '') }
}

/**
 * Показывает короткое время строки: часы, минуты, секунды и миллисекунды.
 */
export function formatLogClock(timestamp: string): string {
  const match = timestamp.match(/T(\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?/)
  if (!match) return timestamp
  return match[2] ? `${match[1]}.${match[2]}` : match[1]
}

function compareLogLines(left: LogLine, right: LogLine): number {
  if (left.timestamp && right.timestamp) {
    const byTime = left.timestamp.localeCompare(right.timestamp)
    if (byTime !== 0) return byTime
  }
  return 0
}

function capLogLines(lines: LogLine[]): LogLine[] {
  if (lines.length <= MAX_LOG_LINES) return lines
  return lines.slice(lines.length - MAX_LOG_LINES)
}
