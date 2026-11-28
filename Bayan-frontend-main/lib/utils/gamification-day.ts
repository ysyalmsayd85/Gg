/**
 * Gamification day-boundary helpers.
 *
 * The backend keys the daily check-in on UTC: `last_active_date` is a
 * UTC `YYYY-MM-DD` string, and a duplicate same-day check-in is rejected with
 * 409 CONFLICT. Any client-side "did I already check in today?" check must
 * therefore compare against the UTC calendar day, not the browser's local one
 * — otherwise every user whose local date has already rolled over (e.g.
 * 23:18 UTC is already "tomorrow" in Riyadh) sees an enabled check-in button
 * whose only possible outcome is a 409.
 */

/** The current UTC calendar day as `YYYY-MM-DD`. */
export function utcToday(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/**
 * Whether `lastActiveDate` is the current UTC day, i.e. the daily check-in
 * for today is already spent. Tolerates `null`/empty/unparsable values by
 * returning false.
 */
export function isCheckedInToday(
  lastActiveDate: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!lastActiveDate) return false
  const day = String(lastActiveDate).slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  return day === utcToday(now)
}
