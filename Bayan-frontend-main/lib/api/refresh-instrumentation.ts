const isDev = process.env.NODE_ENV !== 'production'

/**
 * After Phase 2, all refreshes flow through the single `refreshTokens()` function
 * in `lib/api/client.ts`. The `auth-store` and `chat` paths were eliminated.
 * The 'interceptor' tag is kept for backward compatibility with metrics/alerts.
 */
export type RefreshPath = 'interceptor'

interface RefreshCounters {
  total: number
  successes: number
  failures: number
  activeCount: number
}

const counters: RefreshCounters = {
  total: 0,
  successes: 0,
  failures: 0,
  activeCount: 0,
}

let refreshStartTime: number | null = null

export function getRefreshCounters(): Readonly<RefreshCounters> {
  return { ...counters }
}

export function resetRefreshCounters(): void {
  counters.total = 0
  counters.successes = 0
  counters.failures = 0
  counters.activeCount = 0
  refreshStartTime = null
}

export function onRefreshStart(path: RefreshPath): void {
  if (!isDev) return

  counters.total++
  counters.activeCount++

  console.debug(`[bayan-refresh] START path="${path}"`, getRefreshCounters())
  refreshStartTime = Date.now()
}

export function onRefreshEnd(
  path: RefreshPath,
  result: 'success' | 'failure',
): void {
  if (!isDev) return

  counters.activeCount = Math.max(0, counters.activeCount - 1)

  if (result === 'success') {
    counters.successes++
  } else {
    counters.failures++
  }

  const duration = refreshStartTime != null ? Date.now() - refreshStartTime : null
  const tag = result === 'success' ? 'END' : 'FAIL'
  console.debug(`[bayan-refresh] ${tag} path="${path}" duration=${duration}ms`, {
    result,
    counters: getRefreshCounters(),
  })
}
