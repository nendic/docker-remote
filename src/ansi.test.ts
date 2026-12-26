import { describe, expect, it } from 'vitest'
import { parseAnsi, stripAnsi } from './ansi'

describe('stripAnsi', () => {
  it('keeps only the visible text from SGR sequences', () => {
    expect(stripAnsi('\u001b[31merror\u001b[0m')).toBe('error')
  })

  it('drops OSC title sequences and leaves surrounding text', () => {
    expect(stripAnsi('a\u001b]0;title\u0007b')).toBe('ab')
  })
})

describe('parseAnsi', () => {
  it('applies bold and a color, then resets the style', () => {
    const segments = parseAnsi('\u001b[1;31mfail\u001b[0m ok')
    expect(segments[0]?.text).toBe('fail')
    expect(segments[0]?.style.isBold).toBe(true)
    expect(segments[0]?.style.color).toBeTruthy()
    expect(segments[1]?.text).toBe(' ok')
    expect(segments[1]?.style.isBold).toBeFalsy()
    expect(segments[1]?.style.color).toBeUndefined()
  })

  it('reads a 256-color cube start as black', () => {
    const segments = parseAnsi('\u001b[38;5;16mink\u001b[0m')
    expect(segments[0]?.text).toBe('ink')
    expect(segments[0]?.style.color).toBe('rgb(0, 0, 0)')
  })
})
