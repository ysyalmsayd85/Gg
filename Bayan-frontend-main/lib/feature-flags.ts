/**
 * Bayan feature flags.
 *
 * Every flag is opt-in through an explicit `=== 'true'` env value; an unset
 * (or any non-boolean) variable falls back to the documented default below.
 *
 * This replaces the old `!== 'false'` resolver, whose default-ON trap silently
 * enabled backend-gated features (HIGHLIGHTS, READING_PROGRESS_SYNC)
 * whenever the env vars were omitted from a deployment.
 *
 * Default table:
 *   ON  — shipped, fully working features  (LIBRARY, READER, REVIEWS, CHAT, …)
 *   ON  — shipped settings every signed-in user should see
 *          (FAV_CATEGORIES, PRIVACY_SETTINGS, READING_HISTORY — moved here
 *          from an inline `process.env.* === 'true'` check in the settings
 *          screen so every environment has one parse path)
 *   OFF — default-off; contracts are now shipped (HIGHLIGHTS, READING_PROGRESS_SYNC)
 *          and the env is expected to opt in explicitly per deployment.
 *   OFF — AUTH_MAGIC_LINK: registered but NOT-EXECUTED (no backend endpoints /
 *          no frontend consumer) — flag documented only, never wired to UI.
 *
 * Gamification (streaks / daily check-ins / achievements) is wired to the
 * real `/users/me/gamification*` API and mounted in the profile screen, so it
 * stays ON by default. The one orphaned screen (a local-only create-challenge
 * form with no backend contract) was removed from the bundle in FP-8.3.
 */
interface FlagDefinition {
  env: string
  default: boolean
  description: string
}

const FLAG_DEFS = {
  LIBRARY: { env: 'NEXT_PUBLIC_FEATURE_LIBRARY', default: true, description: 'Library page' },
  READER: { env: 'NEXT_PUBLIC_FEATURE_READER', default: true, description: 'Book reader' },
  REVIEWS: { env: 'NEXT_PUBLIC_FEATURE_REVIEWS', default: true, description: 'Book reviews' },
  NOTIFICATIONS: { env: 'NEXT_PUBLIC_FEATURE_NOTIFICATIONS', default: true, description: 'Notifications' },
  DISCOVER_API: { env: 'NEXT_PUBLIC_FEATURE_DISCOVER', default: true, description: 'Discover page' },
  PROFILE_EXTENDED: { env: 'NEXT_PUBLIC_FEATURE_PROFILE_EXTENDED', default: true, description: 'Extended profile' },
  ADMIN_EXTENDED: { env: 'NEXT_PUBLIC_FEATURE_ADMIN_EXTENDED', default: true, description: 'Extended admin' },
  CHAT: { env: 'NEXT_PUBLIC_FEATURE_CHAT', default: true, description: 'AI chat' },
  BILLING: { env: 'NEXT_PUBLIC_FEATURE_BILLING', default: true, description: 'Billing' },
  GAMIFICATION: { env: 'NEXT_PUBLIC_FEATURE_GAMIFICATION', default: true, description: 'Streaks / check-ins / achievements' },
  CONTENT_LICENSING: { env: 'NEXT_PUBLIC_FEATURE_CONTENT_LICENSING', default: true, description: 'Publishing licensing' },
  CONTENT_REPORTING: { env: 'NEXT_PUBLIC_FEATURE_CONTENT_REPORTING', default: true, description: 'Content reporting' },
  SELF_PUBLISHING: { env: 'NEXT_PUBLIC_FEATURE_SELF_PUBLISHING', default: true, description: 'Self-publishing submissions' },
  VOCABULARY: { env: 'NEXT_PUBLIC_FEATURE_VOCABULARY', default: true, description: 'Vocabulary & SRS review' },
  TRANSLATION_ENHANCED: { env: 'NEXT_PUBLIC_FEATURE_TRANSLATION_ENHANCED', default: true, description: 'Enhanced translation metadata' },
  FAV_CATEGORIES: { env: 'NEXT_PUBLIC_FEATURE_FAV_CATEGORIES', default: true, description: 'Settings: favourite categories' },
  PRIVACY_SETTINGS: { env: 'NEXT_PUBLIC_FEATURE_PRIVACY_SETTINGS', default: true, description: 'Settings: data permissions' },
  READING_HISTORY: { env: 'NEXT_PUBLIC_FEATURE_READING_HISTORY', default: true, description: 'Settings: reading history' },
  // ADMIN_RESTORE_BACKUP: POST /admin/system/backup/restore/{name} is present
  // in the openapi contract and marked verified (Phase 0/2.8) — enabled by
  // default.
  ADMIN_RESTORE_BACKUP: { env: 'NEXT_PUBLIC_FEATURE_ADMIN_RESTORE_BACKUP', default: true, description: 'Admin backup restore' },
  HIGHLIGHTS: { env: 'NEXT_PUBLIC_FEATURE_HIGHLIGHTS', default: false, description: 'Highlight anchors — backend note-anchor contract shipped (NoteAnchorIn/Out, /reader/{book_id}/notes/{note_id}/anchor); enable per deployment' },
  READING_PROGRESS_SYNC: { env: 'NEXT_PUBLIC_FEATURE_READING_PROGRESS_SYNC', default: false, description: 'Cross-device reading progress — backend GET/PUT /users/me/reading-progress contract shipped; enable per deployment' },
  // AUTH_MAGIC_LINK: registered so the flag is explicit in every deployment,
  // but the feature is NOT-EXECUTED — there is no frontend consumer and the
  // backend has no POST /auth/magic-link (or /auth/magic-link/verify) endpoint.
  // Do not wire UI to this flag until the backend contract ships.
  AUTH_MAGIC_LINK: { env: 'NEXT_PUBLIC_FEATURE_AUTH_MAGIC_LINK', default: false, description: 'Magic-link auth — NOT-EXECUTED (no endpoints/consumer); flag documented only' },
} as const satisfies Record<string, FlagDefinition>

//
// Env reads must be *static* member accesses. Next.js inlines
// `process.env.NEXT_PUBLIC_X` into the client bundle at build time, but a
// dynamic `process.env[def.env]` survives into the browser as a lookup on an
// empty object. Reading the table dynamically therefore always returned
// undefined on the client, `resolveFlag(undefined, fallback)` handed back the
// documented default, and no deployment could ever override a flag: the three
// default-OFF flags (HIGHLIGHTS, READING_PROGRESS_SYNC, AUTH_MAGIC_LINK) were
// unreachable in the browser no matter what the env said.
//
// Keep this list in sync with FLAG_DEFS — tests/unit/feature-flags.test.ts
// asserts the two stay aligned.
const ENV_OVERRIDES: Record<string, string | undefined> = {
  NEXT_PUBLIC_FEATURE_LIBRARY: process.env.NEXT_PUBLIC_FEATURE_LIBRARY,
  NEXT_PUBLIC_FEATURE_READER: process.env.NEXT_PUBLIC_FEATURE_READER,
  NEXT_PUBLIC_FEATURE_REVIEWS: process.env.NEXT_PUBLIC_FEATURE_REVIEWS,
  NEXT_PUBLIC_FEATURE_NOTIFICATIONS: process.env.NEXT_PUBLIC_FEATURE_NOTIFICATIONS,
  NEXT_PUBLIC_FEATURE_DISCOVER: process.env.NEXT_PUBLIC_FEATURE_DISCOVER,
  NEXT_PUBLIC_FEATURE_PROFILE_EXTENDED: process.env.NEXT_PUBLIC_FEATURE_PROFILE_EXTENDED,
  NEXT_PUBLIC_FEATURE_ADMIN_EXTENDED: process.env.NEXT_PUBLIC_FEATURE_ADMIN_EXTENDED,
  NEXT_PUBLIC_FEATURE_CHAT: process.env.NEXT_PUBLIC_FEATURE_CHAT,
  NEXT_PUBLIC_FEATURE_BILLING: process.env.NEXT_PUBLIC_FEATURE_BILLING,
  NEXT_PUBLIC_FEATURE_GAMIFICATION: process.env.NEXT_PUBLIC_FEATURE_GAMIFICATION,
  NEXT_PUBLIC_FEATURE_CONTENT_LICENSING: process.env.NEXT_PUBLIC_FEATURE_CONTENT_LICENSING,
  NEXT_PUBLIC_FEATURE_CONTENT_REPORTING: process.env.NEXT_PUBLIC_FEATURE_CONTENT_REPORTING,
  NEXT_PUBLIC_FEATURE_SELF_PUBLISHING: process.env.NEXT_PUBLIC_FEATURE_SELF_PUBLISHING,
  NEXT_PUBLIC_FEATURE_VOCABULARY: process.env.NEXT_PUBLIC_FEATURE_VOCABULARY,
  NEXT_PUBLIC_FEATURE_TRANSLATION_ENHANCED: process.env.NEXT_PUBLIC_FEATURE_TRANSLATION_ENHANCED,
  NEXT_PUBLIC_FEATURE_FAV_CATEGORIES: process.env.NEXT_PUBLIC_FEATURE_FAV_CATEGORIES,
  NEXT_PUBLIC_FEATURE_PRIVACY_SETTINGS: process.env.NEXT_PUBLIC_FEATURE_PRIVACY_SETTINGS,
  NEXT_PUBLIC_FEATURE_READING_HISTORY: process.env.NEXT_PUBLIC_FEATURE_READING_HISTORY,
  NEXT_PUBLIC_FEATURE_ADMIN_RESTORE_BACKUP: process.env.NEXT_PUBLIC_FEATURE_ADMIN_RESTORE_BACKUP,
  NEXT_PUBLIC_FEATURE_HIGHLIGHTS: process.env.NEXT_PUBLIC_FEATURE_HIGHLIGHTS,
  NEXT_PUBLIC_FEATURE_READING_PROGRESS_SYNC: process.env.NEXT_PUBLIC_FEATURE_READING_PROGRESS_SYNC,
  NEXT_PUBLIC_FEATURE_AUTH_MAGIC_LINK: process.env.NEXT_PUBLIC_FEATURE_AUTH_MAGIC_LINK,
}

export type FeatureFlag = keyof typeof FLAG_DEFS

type FlagValues = { [K in FeatureFlag]: boolean }

/**
 * Explicit-enable resolver: only `true`/`false` override the documented
 * default. Anything else (unset, '1', 'yes'…) keeps the default, so a
 * default-OFF flag can never turn on silently.
 */
function resolveFlag(raw: string | undefined, fallback: boolean): boolean {
  if (raw === 'true') return true
  if (raw === 'false') return false
  return fallback
}

export const FEATURE_FLAGS = Object.fromEntries(
  Object.entries(FLAG_DEFS).map(([key, def]) => [
    key,
    resolveFlag(ENV_OVERRIDES[def.env], def.default),
  ]),
) as FlagValues

export function isFeatureEnabled(flag: FeatureFlag): boolean {
  return FEATURE_FLAGS[flag]
}