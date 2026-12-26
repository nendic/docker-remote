/**
 * Возвращает тон бейджа по статусу Compose-проекта.
 */
export function composeTone(status: string): string {
  const value = status.toLowerCase()
  if (value.includes('run') || value.includes('up')) return 'running'
  if (value.includes('exit') || value.includes('stop')) return 'exited'
  return 'paused'
}
