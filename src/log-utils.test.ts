import { describe, expect, it } from 'vitest'
import {
  appendLogChunk,
  filterLogLines,
  formatLogClock,
  formatLogLines,
  splitLogDisplay,
  splitLogLines,
} from './log-utils'

describe('splitLogLines', () => {
  it('merges stdout and stderr by Docker timestamp', () => {
    const lines = splitLogLines({
      stdout: '2024-01-02T10:00:02.000Z later\n',
      stderr: '2024-01-02T10:00:01.000Z earlier\n',
    })
    expect(lines.map((line) => line.text)).toEqual([
      '2024-01-02T10:00:01.000Z earlier',
      '2024-01-02T10:00:02.000Z later',
    ])
    expect(lines.map((line) => line.stream)).toEqual(['stderr', 'stdout'])
  })

  it('gives duplicate lines distinct keys', () => {
    const lines = splitLogLines({
      stdout: 'same\nsame\n',
      stderr: '',
    })
    expect(lines).toHaveLength(2)
    expect(lines[0]?.key).not.toBe(lines[1]?.key)
  })
})

describe('appendLogChunk', () => {
  it('keeps the newest 2000 lines', () => {
    const initial = Array.from({ length: 1999 }, (_, index) => `line-${index}`).join('\n')
    const lines = appendLogChunk(splitLogLines({ stdout: `${initial}\n`, stderr: '' }), 'stdout', 'line-1999\nline-2000\n')
    expect(lines).toHaveLength(2000)
    expect(lines[0]?.text).toBe('line-1')
    expect(lines[1999]?.text).toBe('line-2000')
  })
})

describe('filterLogLines', () => {
  const lines = splitLogLines({
    stdout: 'Ready on \u001b[32mport 80\u001b[0m\n',
    stderr: 'disk full\n',
  })

  it('keeps only the selected stream', () => {
    expect(filterLogLines(lines, '', 'stderr').map((line) => line.text)).toEqual(['disk full'])
  })

  it('searches visible text without ANSI codes', () => {
    expect(filterLogLines(lines, 'PORT 80', 'all').map((line) => line.stream)).toEqual(['stdout'])
  })
})

describe('formatLogLines', () => {
  it('joins stripped lines with newlines', () => {
    const lines = splitLogLines({
      stdout: '\u001b[31mfail\u001b[0m\n',
      stderr: 'warn\n',
    })
    expect(formatLogLines(lines)).toBe('fail\nwarn')
  })
})

describe('splitLogDisplay', () => {
  it('separates the Docker timestamp from the message', () => {
    expect(splitLogDisplay('2024-01-02T03:04:05.678Z hello')).toEqual({
      timestamp: '2024-01-02T03:04:05.678Z',
      message: 'hello',
    })
  })

  it('leaves a line without a timestamp unchanged', () => {
    expect(splitLogDisplay('plain line')).toEqual({ timestamp: '', message: 'plain line' })
  })
})

describe('formatLogClock', () => {
  it('shows hours, minutes, seconds and milliseconds', () => {
    expect(formatLogClock('2024-01-02T03:04:05.678901Z')).toBe('03:04:05.678')
  })
})
