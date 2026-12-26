import { describe, expect, it } from 'vitest'
import { pluralCount, t } from './i18n'
import { translateError } from './error-i18n'
import { applyPreferences } from './preferences'

describe('t', () => {
  it('returns Russian and English strings', () => {
    expect(t('settings', undefined, 'ru')).toBe('Настройки')
    expect(t('settings', undefined, 'en')).toBe('Settings')
    expect(t('importedHosts', { count: 3 }, 'en')).toBe('Imported servers: 3')
  })
})

describe('pluralCount', () => {
  it('uses English singular and plural forms', () => {
    expect(pluralCount(1, { one: 'coreOne', few: 'coreFew', many: 'coreMany' }, 'en')).toBe('1 core')
    expect(pluralCount(2, { one: 'coreOne', few: 'coreFew', many: 'coreMany' }, 'en')).toBe('2 cores')
  })

  it('keeps Russian plural forms', () => {
    expect(pluralCount(2, { one: 'coreOne', few: 'coreFew', many: 'coreMany' }, 'ru')).toBe('2 ядра')
  })
})

describe('translateError', () => {
  it('translates a known backend error when the locale is English', () => {
    applyPreferences({ theme: 'dark', locale: 'en' })
    expect(translateError('Сервер не найден')).toBe('Server was not found')
    applyPreferences({ theme: 'dark', locale: 'ru' })
  })
})
