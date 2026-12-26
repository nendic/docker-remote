import { describe, expect, it } from 'vitest'
import { normalizePreferences } from './preferences'

describe('normalizePreferences', () => {
  it('keeps a light English preference', () => {
    expect(normalizePreferences({ theme: 'light', locale: 'en' })).toEqual({ theme: 'light', locale: 'en' })
  })

  it('falls back to the dark Russian defaults', () => {
    expect(normalizePreferences(null)).toEqual({ theme: 'dark', locale: 'ru' })
    expect(normalizePreferences({ theme: 'blue', locale: 'de' })).toEqual({ theme: 'dark', locale: 'ru' })
  })
})
