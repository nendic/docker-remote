import type { CSSProperties, ReactNode } from 'react'
import { parseAnsi, stripAnsi, type AnsiStyle } from '../ansi'

interface AnsiTextProps {
  text: string
  query?: string
}

/**
 * Показывает строку лога с ANSI-оформлением и подсветкой поиска.
 */
export function AnsiText({ text, query = '' }: AnsiTextProps) {
  const segments = parseAnsi(text)
  const visible = stripAnsi(text)
  const ranges = findMatchRanges(visible, query)
  const seen = new Map<string, number>()
  let offset = 0
  return (
    <>
      {segments.map((segment) => {
        const start = offset
        offset += segment.text.length
        const base = `${segment.text}|${segment.style.color ?? ''}|${segment.style.background ?? ''}`
        const count = seen.get(base) ?? 0
        seen.set(base, count + 1)
        return (
          <span key={`${base}|${count}`} style={toCss(segment.style)}>
            {highlightSegment(segment.text, start, ranges)}
          </span>
        )
      })}
    </>
  )
}

function toCss(style: AnsiStyle): CSSProperties {
  return {
    color: style.color,
    backgroundColor: style.background,
    fontWeight: style.isBold ? 700 : undefined,
    opacity: style.isDim ? 0.72 : undefined,
    fontStyle: style.isItalic ? 'italic' : undefined,
    textDecoration: style.isUnderline ? 'underline' : undefined,
  }
}

function findMatchRanges(text: string, query: string): Array<{ start: number; end: number }> {
  const needle = query.trim().toLowerCase()
  if (!needle) return []
  const lowerText = text.toLowerCase()
  const ranges: Array<{ start: number; end: number }> = []
  let from = 0
  let matchIndex = lowerText.indexOf(needle, from)
  while (matchIndex >= 0) {
    ranges.push({ start: matchIndex, end: matchIndex + needle.length })
    from = matchIndex + needle.length
    matchIndex = lowerText.indexOf(needle, from)
  }
  return ranges
}

function highlightSegment(
  text: string,
  segmentStart: number,
  ranges: Array<{ start: number; end: number }>,
): ReactNode {
  if (ranges.length === 0) return text
  const segmentEnd = segmentStart + text.length
  const parts: ReactNode[] = []
  let cursor = 0
  for (const range of ranges) {
    const start = Math.max(range.start, segmentStart)
    const end = Math.min(range.end, segmentEnd)
    if (start >= end) continue
    const localStart = start - segmentStart
    const localEnd = end - segmentStart
    if (localStart > cursor) parts.push(text.slice(cursor, localStart))
    parts.push(
      <mark key={`${range.start}-${localStart}`} className="log-hit">
        {text.slice(localStart, localEnd)}
      </mark>,
    )
    cursor = localEnd
  }
  if (cursor < text.length) parts.push(text.slice(cursor))
  return parts
}
