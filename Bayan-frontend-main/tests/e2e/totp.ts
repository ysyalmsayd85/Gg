/**
 * Minimal TOTP (RFC 6238) implementation for E2E tests.
 * Uses Node.js built-in crypto — no external dependencies needed.
 */
import { createHmac } from 'crypto'

/**
 * Generate a TOTP code from a base32-encoded secret.
 * @param secret - Base32-encoded shared secret (e.g., "JBSWY3DPEHPK3PXP")
 * @param timeStep - Time step in seconds (default 30)
 * @param digits - Number of digits in the code (default 6)
 */
export function generateTOTP(
  secret: string,
  timeStep = 30,
  digits = 6,
): string {
  const key = base32Decode(secret)
  const epoch = Math.floor(Date.now() / 1000)
  const counter = Math.floor(epoch / timeStep)

  // Convert counter to 8-byte big-endian buffer
  const counterBuf = Buffer.alloc(8)
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0)
  counterBuf.writeUInt32BE(counter >>> 0, 4)

  // HMAC-SHA1
  const hmac = createHmac('sha1', key).update(counterBuf).digest()

  // Dynamic truncation
  const offset = hmac[hmac.length - 1] & 0x0f
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff)

  const otp = code % Math.pow(10, digits)
  return otp.toString().padStart(digits, '0')
}

/**
 * Decode a base32-encoded string to a Buffer.
 */
function base32Decode(input: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const cleaned = input.replace(/[\s=-]+$/g, '').toUpperCase()
  let bits = ''

  for (const char of cleaned) {
    const val = alphabet.indexOf(char)
    if (val === -1) throw new Error(`Invalid base32 character: ${char}`)
    bits += val.toString(2).padStart(5, '0')
  }

  const bytes = Buffer.alloc(Math.floor(bits.length / 8))
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2)
  }
  return bytes
}

