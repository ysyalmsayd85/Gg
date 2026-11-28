/**
 * Cross-worker state for the 2FA suite.
 *
 * `fullyParallel: true` hands each test to whatever worker is free, and a fresh
 * worker re-evaluates module scope — so a TOTP secret held in a module-level
 * `let` is only visible to the worker that obtained it. A test that lands
 * elsewhere cannot complete a challenge and silently degrades to a skip.
 *
 * The account is deliberately stable across runs (a per-run address would
 * exhaust the backend's hardcoded 3/hour per-IP register bucket), which means
 * 2FA stays enrolled between runs. So the secret has to outlive both the worker
 * *and* the run: it is written to a small JSON file under
 * `node_modules/.cache/bayan-e2e/` and read back by whichever worker needs it.
 *
 * This is a disposable local test fixture. The file lives under node_modules so
 * it is never committed, and `E2E_STATE_DIR` can point it elsewhere.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const STATE_DIR =
  process.env.E2E_STATE_DIR || join(process.cwd(), 'node_modules', '.cache', 'bayan-e2e')
const SECRETS_FILE = join(STATE_DIR, '2fa-secrets.json')

type SecretStore = Record<string, string>

function readStore(): SecretStore {
  try {
    const parsed: unknown = JSON.parse(readFileSync(SECRETS_FILE, 'utf8'))
    if (parsed && typeof parsed === 'object') return parsed as SecretStore
    return {}
  } catch {
    return {}
  }
}

function writeStore(store: SecretStore): void {
  mkdirSync(STATE_DIR, { recursive: true })
  writeFileSync(SECRETS_FILE, `${JSON.stringify(store, null, 2)}\n`, 'utf8')
}

/** The TOTP secret last issued to `email` by this harness, if any. */
export function readPersistedSecret(email: string): string | null {
  const secret = readStore()[email]
  return typeof secret === 'string' && secret !== '' ? secret : null
}

/**
 * Record the secret the backend just issued for `email`. Called on every
 * `POST /users/me/2fa/setup`, because the backend rotates the secret on each
 * setup and the previous value stops verifying.
 */
export function persistSecret(email: string, secret: string): void {
  if (!secret) return
  const store = readStore()
  if (store[email] === secret) return
  store[email] = secret
  writeStore(store)
}

/**
 * Drop the stored secret once the account is no longer enrolled — a leftover
 * entry would be offered to the next run as if it were still valid.
 */
export function clearPersistedSecret(email: string): void {
  const store = readStore()
  if (!(email in store)) return
  delete store[email]
  writeStore(store)
}

/** Remove the whole store. Only used to recover a stale/locked-out account. */
export function resetSecretStore(): void {
  rmSync(SECRETS_FILE, { force: true })
}

/**
 * Why an enrolled account with no stored secret cannot be recovered, and the
 * one legitimate way out of it.
 *
 * There is deliberately no product-level escape hatch: `disable` demands a
 * current TOTP code, and no other endpoint takes a password to drop an
 * enrolment. That is the security property under test, not a bug. The only
 * recovery is operator-side, against the local database — so say exactly what
 * to run rather than leaving an anonymous skip in the report.
 */
export function lockoutHint(email: string): string {
  return [
    `${email} is enrolled in 2FA but its TOTP secret is not in ${SECRETS_FILE}.`,
    'Disable cannot run without a current code, so the account is unreachable by design.',
    'To recover this local account:',
    "  docker exec bayan-local-postgres psql -U postgres -d bayan -c \"",
    `    delete from user_totp where user_id = (select id from user_accounts where email = '${email}');\"`,
    '  pnpm e2e:reset-2fa   # does the same for every suite account',
  ].join('\n')
}
