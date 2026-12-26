/**
 * Выполняет асинхронные шаги строго по очереди.
 */
export async function runSequentially<T>(items: readonly T[], run: (item: T) => Promise<void>): Promise<void> {
  const [first, ...rest] = items
  if (first === undefined) return
  await run(first)
  await runSequentially(rest, run)
}
