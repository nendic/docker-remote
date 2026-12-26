import { describe, expect, it } from 'vitest'
import type { ContainerInfo, ContainerStats } from './types'
import {
  aggregateDashboardStats,
  findContainerStats,
  formatBytes,
  formatHostCpu,
  formatHostCpuShare,
  formatMemoryUsed,
  hostCpuMeter,
  parsePercent,
  parseSize,
  parseSizePair,
} from './stats-utils'

const container: ContainerInfo = {
  id: 'abc123',
  shortId: 'abc',
  name: 'web',
  image: 'nginx',
  command: 'nginx',
  created: '',
  status: 'Up',
  state: 'running',
  ports: '',
  runningFor: '',
  health: '',
}

function stats(partial: Partial<ContainerStats> & Pick<ContainerStats, 'id'>): ContainerStats {
  return {
    name: 'web',
    cpuPercent: '0%',
    memoryUsage: '0B / 0B',
    memoryPercent: '0%',
    netIo: '0B / 0B',
    blockIo: '0B / 0B',
    pids: '0',
    ...partial,
  }
}

describe('findContainerStats', () => {
  it('finds stats by id, then short id, then name', () => {
    const byName = stats({ id: 'other', cpuPercent: '3%' })
    expect(findContainerStats({ web: byName }, container)?.cpuPercent).toBe('3%')
    expect(findContainerStats({ abc: stats({ id: 'abc', cpuPercent: '2%' }), web: byName }, container)?.cpuPercent).toBe(
      '2%',
    )
    expect(
      findContainerStats({ abc123: stats({ id: 'abc123', cpuPercent: '1%' }), abc: stats({ id: 'abc', cpuPercent: '2%' }) }, container)
        ?.cpuPercent,
    ).toBe('1%')
  })
})

describe('aggregateDashboardStats', () => {
  it('sums CPU and averages memory percent across sampled containers', () => {
    const second: ContainerInfo = { ...container, id: 'def456', shortId: 'def', name: 'db' }
    const metrics = aggregateDashboardStats([container, second], {
      abc123: stats({
        id: 'abc123',
        cpuPercent: '10%',
        memoryPercent: '10%',
        memoryUsage: '1KiB / 4KiB',
        netIo: '1KiB / 2KiB',
      }),
      def456: stats({
        id: 'def456',
        name: 'db',
        cpuPercent: '20%',
        memoryPercent: '30%',
        memoryUsage: '3KiB / 8KiB',
        netIo: '3KiB / 4KiB',
      }),
    })
    expect(metrics.cpu).toBe(30)
    expect(metrics.memoryPercent).toBe(20)
    expect(metrics.memoryUsed).toBe(4096)
    expect(metrics.memoryLimit).toBe(8192)
    expect(metrics.netRx).toBe(4096)
    expect(metrics.netTx).toBe(6144)
    expect(metrics.sampled).toBe(2)
  })
})

describe('parse helpers', () => {
  it('reads a percent with a comma', () => {
    expect(parsePercent('12,5%')).toBe(12.5)
  })

  it('reads binary sizes and pairs', () => {
    expect(parseSize('1.5MiB')).toBe(1572864)
    expect(parseSizePair('1KiB / 2KiB')).toEqual({ left: 1024, right: 2048 })
  })
})

describe('format helpers', () => {
  it('formats bytes with one decimal below 10 units', () => {
    expect(formatBytes(1536)).toBe('1.5 KiB')
    expect(formatBytes(10 * 1024 * 1024)).toBe('10 MiB')
    expect(formatBytes(0)).toBe('0 B')
  })

  it('shows only used memory for a compact table cell', () => {
    expect(formatMemoryUsed('1.5MiB / 4GiB')).toBe('1.5 MiB')
    expect(formatMemoryUsed('116.7MiB / 15.61GiB')).toBe('117 MiB')
    expect(formatMemoryUsed('')).toBe('—')
  })

  it('shows container CPU against the host core capacity', () => {
    expect(formatHostCpu(12.34, 0)).toBe('12.3%')
    expect(formatHostCpu(12.34, 2)).toBe('12.3% из 200.0%')
    expect(formatHostCpuShare(208, 16)).toBe('13.0%')
    expect(formatHostCpuShare(12.34, 0)).toBe('12.3%')
    expect(hostCpuMeter(250, 2)).toBe(100)
    expect(hostCpuMeter(50, 0)).toBe(50)
  })
})
