'use client'

const DEVICE_ID_KEY = 'bayan_device_id'

// Fallback for the case where localStorage exists but throws (Safari private
// mode, blocked third-party storage, quota exceeded). Without it `getDeviceId`
// returned null and the offline endpoints — which require a non-empty
// device_id (min_length=1 on both DownloadBookBody and MarkOpenedBody) —
// answered 422 for a download the user had just asked for.
let memoryDeviceId: string | null = null

function newDeviceId(): string {
  return `web-${crypto.randomUUID()}`
}

// Stable per-browser device identifier used by the offline download endpoints
// (GET/POST/DELETE /offline/downloads). Generated once and persisted so
// downloads are tracked against this device across reloads.
export function getDeviceId(): string | null {
  // No window means no per-device identity to speak of (SSR/prerender).
  if (typeof window === 'undefined') return null
  try {
    const stored = window.localStorage.getItem(DEVICE_ID_KEY)
    if (stored) return stored
    const id = newDeviceId()
    window.localStorage.setItem(DEVICE_ID_KEY, id)
    return id
  } catch {
    // Storage is unavailable — keep one id for the life of the tab so a
    // download is still scoped to a real device instead of failing on null.
    if (!memoryDeviceId) memoryDeviceId = newDeviceId()
    return memoryDeviceId
  }
}
