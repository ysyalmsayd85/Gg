/**
 * Canonical public site URL.
 *
 * Deployment should set `NEXT_PUBLIC_SITE_URL` (the Dockerfile exposes it as a
 * build arg). If it is missing we fall back to a local-development URL rather
 * than a hard-coded production host, so metadata/JSON-LD never silently points
 * at a production domain nobody configured.
 */
export const DEFAULT_SITE_URL = 'http://localhost:3000'

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL