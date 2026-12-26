export const MODAL_MOTION_MS = 180
export const DETAIL_MOTION_MS = 220

/**
 * Возвращает длительность анимации с учётом prefers-reduced-motion.
 */
export function getMotionDuration(durationMs: number): number {
  if (typeof window === 'undefined') return durationMs
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : durationMs
}
