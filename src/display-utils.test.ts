import { describe, expect, it } from 'vitest'
import { formatContainerState, formatCreated, formatDockerStatus, formatHealth, formatRunningFor } from './display-utils'

describe('formatDockerStatus', () => {
  it('translates a running container status', () => {
    expect(formatDockerStatus('Up 3 hours')).toBe('Работает 3 часа')
    expect(formatDockerStatus('Up 1 hour')).toBe('Работает 1 час')
    expect(formatDockerStatus('Up 2 days (healthy)')).toBe('Работает 2 дня · в порядке')
  })

  it('translates a stopped container status', () => {
    expect(formatDockerStatus('Exited (0) 2 days ago')).toBe('Остановлен (0) 2 дня назад')
  })

  it('keeps an unknown status unchanged', () => {
    expect(formatDockerStatus('Custom status')).toBe('Custom status')
    expect(formatDockerStatus('')).toBe('—')
  })

  it('translates status into English', () => {
    expect(formatDockerStatus('Up 3 hours', 'en')).toBe('Running 3 hours')
    expect(formatDockerStatus('Exited (0) 2 days ago', 'en')).toBe('Stopped (0) 2 days ago')
  })
})

describe('formatRunningFor', () => {
  it('translates docker running duration into Russian', () => {
    expect(formatRunningFor('8 minutes ago')).toBe('8 минут')
    expect(formatRunningFor('1 hour ago')).toBe('1 час')
    expect(formatRunningFor('About a minute')).toBe('около минуты')
  })

  it('translates docker running duration into English', () => {
    expect(formatRunningFor('8 minutes ago', 'en')).toBe('8 minutes')
    expect(formatRunningFor('1 hour ago', 'en')).toBe('1 hour')
    expect(formatRunningFor('About a minute', 'en')).toBe('about a minute')
  })

  it('keeps an empty duration as a dash', () => {
    expect(formatRunningFor('')).toBe('—')
  })
})

describe('formatContainerState', () => {
  it('translates docker states', () => {
    expect(formatContainerState('running')).toBe('работает')
    expect(formatContainerState('exited')).toBe('остановлен')
    expect(formatContainerState('paused')).toBe('пауза')
  })
})

describe('formatHealth', () => {
  it('translates healthcheck values', () => {
    expect(formatHealth('healthy')).toBe('в порядке')
    expect(formatHealth('unhealthy')).toBe('проблема')
    expect(formatHealth('')).toBe('—')
  })
})

describe('formatCreated', () => {
  it('turns an ISO timestamp into a local date', () => {
    const formatted = formatCreated('2026-12-26T16:23:40.534988271Z')
    expect(formatted).not.toContain('T')
    expect(formatted).toContain('2026')
  })

  it('keeps an unknown value unchanged', () => {
    expect(formatCreated('3 hours ago')).toBe('3 hours ago')
    expect(formatCreated('')).toBe('—')
  })
})
