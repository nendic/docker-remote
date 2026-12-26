export interface AnsiStyle {
  color?: string
  background?: string
  isBold?: boolean
  isDim?: boolean
  isItalic?: boolean
  isUnderline?: boolean
}

export interface AnsiSegment {
  text: string
  style: AnsiStyle
}

const ESC = '\u001b'
const CSI = '\u009b'
const ANSI_COLORS = [
  '#7f93a3',
  '#ff6b7d',
  '#7eaa9b',
  '#d4b06a',
  '#8aa4c4',
  '#d48cff',
  '#5ad4e6',
  '#e8f1f6',
]
const ANSI_BRIGHT_COLORS = [
  '#9bb0bf',
  '#ff8b98',
  '#9fd0be',
  '#e4c48a',
  '#b7c9de',
  '#e4b0ff',
  '#8ae8f4',
  '#ffffff',
]

/**
 * Убирает ANSI-последовательности и оставляет только видимый текст.
 */
export function stripAnsi(text: string): string {
  return parseAnsi(text)
    .map((segment) => segment.text)
    .join('')
}

/**
 * Разбирает ANSI SGR-коды и возвращает фрагменты с оформлением.
 */
export function parseAnsi(text: string): AnsiSegment[] {
  const segments: AnsiSegment[] = []
  let style: AnsiStyle = {}
  let index = 0
  let buffer = ''

  function flush() {
    if (!buffer) return
    segments.push({ text: buffer, style: { ...style } })
    buffer = ''
  }

  while (index < text.length) {
    const sequence = readSequence(text, index)
    if (!sequence) {
      buffer += text[index]
      index += 1
      continue
    }
    flush()
    if (sequence.isSgr) style = applySgr(style, sequence.params)
    index = sequence.nextIndex
  }
  flush()
  return segments
}

interface AnsiSequence {
  nextIndex: number
  isSgr: boolean
  params: number[]
}

function readSequence(text: string, index: number): AnsiSequence | null {
  const char = text[index]
  if (char === ESC || char === CSI) return readEscSequence(text, index)
  if (char === '[' && isBareSgr(text, index)) return readBareSgr(text, index)
  return null
}

function readEscSequence(text: string, index: number): AnsiSequence | null {
  const start = text[index] === CSI ? index + 1 : index + 1
  if (text[index] === ESC) {
    const next = text[index + 1]
    if (next === ']') return readOscSequence(text, index)
    if (next !== '[') return { nextIndex: Math.min(text.length, index + 2), isSgr: false, params: [] }
  }
  return readCsiSequence(text, text[index] === CSI ? start : index + 2)
}

function readCsiSequence(text: string, start: number): AnsiSequence {
  let index = start
  while (index < text.length && !isCsiFinal(text[index])) index += 1
  const finalChar = text[index] ?? ''
  const body = text.slice(start, index)
  return {
    nextIndex: Math.min(text.length, index + 1),
    isSgr: finalChar === 'm',
    params: parseSgrParams(body),
  }
}

function readOscSequence(text: string, index: number): AnsiSequence {
  let cursor = index + 2
  while (cursor < text.length) {
    if (text[cursor] === '\u0007') return { nextIndex: cursor + 1, isSgr: false, params: [] }
    if (text[cursor] === ESC && text[cursor + 1] === '\\') return { nextIndex: cursor + 2, isSgr: false, params: [] }
    cursor += 1
  }
  return { nextIndex: text.length, isSgr: false, params: [] }
}

function isBareSgr(text: string, index: number): boolean {
  if (index > 0) {
    const previous = text[index - 1] ?? ''
    if (previous !== 'm' && previous !== ']') return false
  }
  return /^\[(?:\d{1,3}(?:;\d{1,3})*)?m/.test(text.slice(index))
}

function readBareSgr(text: string, index: number): AnsiSequence {
  const match = text.slice(index).match(/^\[((?:\d{1,3}(?:;\d{1,3})*)?)m/)
  const raw = match?.[1] ?? ''
  return {
    nextIndex: index + (match?.[0].length ?? 1),
    isSgr: true,
    params: parseSgrParams(raw),
  }
}

function isCsiFinal(char: string): boolean {
  const code = char.charCodeAt(0)
  return code >= 0x40 && code <= 0x7e
}

function parseSgrParams(body: string): number[] {
  if (!body) return [0]
  return body
    .split(';')
    .filter((part) => part.length > 0 && !part.includes('?'))
    .map((part) => Number.parseInt(part, 10))
    .filter((value) => Number.isFinite(value))
}

function applySgr(current: AnsiStyle, params: number[]): AnsiStyle {
  let style = { ...current }
  for (let index = 0; index < params.length; index += 1) {
    const code = params[index] ?? 0
    if (code === 0) {
      style = {}
      continue
    }
    if (code === 1) style.isBold = true
    else if (code === 2) style.isDim = true
    else if (code === 3) style.isItalic = true
    else if (code === 4) style.isUnderline = true
    else if (code === 22) {
      style.isBold = false
      style.isDim = false
    } else if (code === 23) style.isItalic = false
    else if (code === 24) style.isUnderline = false
    else if (code === 39) style.color = undefined
    else if (code === 49) style.background = undefined
    else if (code >= 30 && code <= 37) style.color = ANSI_COLORS[code - 30]
    else if (code >= 90 && code <= 97) style.color = ANSI_BRIGHT_COLORS[code - 90]
    else if (code >= 40 && code <= 47) style.background = ANSI_COLORS[code - 40]
    else if (code >= 100 && code <= 107) style.background = ANSI_BRIGHT_COLORS[code - 100]
    else if (code === 38 || code === 48) {
      const parsed = readExtendedColor(params, index)
      if (code === 38) style.color = parsed.color
      else style.background = parsed.color
      index = parsed.nextIndex
    }
  }
  return style
}

function readExtendedColor(params: number[], index: number): { color?: string; nextIndex: number } {
  const mode = params[index + 1]
  if (mode === 5) return { color: colorFrom256(params[index + 2] ?? 0), nextIndex: index + 2 }
  if (mode === 2) {
    const red = params[index + 2] ?? 0
    const green = params[index + 3] ?? 0
    const blue = params[index + 4] ?? 0
    return { color: `rgb(${red}, ${green}, ${blue})`, nextIndex: index + 4 }
  }
  return { nextIndex: index }
}

function colorFrom256(value: number): string {
  if (value < 8) return ANSI_COLORS[value] ?? ANSI_COLORS[7]
  if (value < 16) return ANSI_BRIGHT_COLORS[value - 8] ?? ANSI_BRIGHT_COLORS[7]
  if (value < 232) {
    const cube = value - 16
    const red = Math.floor(cube / 36)
    const green = Math.floor((cube % 36) / 6)
    const blue = cube % 6
    return `rgb(${cubeChannel(red)}, ${cubeChannel(green)}, ${cubeChannel(blue)})`
  }
  const gray = 8 + (value - 232) * 10
  return `rgb(${gray}, ${gray}, ${gray})`
}

function cubeChannel(value: number): number {
  return value === 0 ? 0 : 55 + value * 40
}
