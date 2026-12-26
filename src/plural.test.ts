import { describe, expect, it } from 'vitest'
import { pluralRu } from './plural'

describe('pluralRu', () => {
  it('uses the singular form for 1 and 21', () => {
    expect(pluralRu(1, 'контейнер', 'контейнера', 'контейнеров')).toBe('1 контейнер')
    expect(pluralRu(21, 'контейнер', 'контейнера', 'контейнеров')).toBe('21 контейнер')
  })

  it('uses the few form for 2-4 and 22-24', () => {
    expect(pluralRu(2, 'ядро', 'ядра', 'ядер')).toBe('2 ядра')
    expect(pluralRu(4, 'ядро', 'ядра', 'ядер')).toBe('4 ядра')
    expect(pluralRu(22, 'ядро', 'ядра', 'ядер')).toBe('22 ядра')
  })

  it('uses the many form for 0, 5-20 and 11-14', () => {
    expect(pluralRu(0, 'том', 'тома', 'томов')).toBe('0 томов')
    expect(pluralRu(5, 'том', 'тома', 'томов')).toBe('5 томов')
    expect(pluralRu(11, 'том', 'тома', 'томов')).toBe('11 томов')
    expect(pluralRu(14, 'том', 'тома', 'томов')).toBe('14 томов')
  })
})
