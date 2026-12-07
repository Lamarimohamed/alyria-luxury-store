const PBKDF2_ITERATIONS = 100_000
const SALT_BYTES = 16
const HASH_BYTES = 32
const ALGORITHM_TAG = 'pbkdf2_sha256'

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i]
  }
  return diff === 0
}

async function deriveKey(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const encoder = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt,
      iterations,
    },
    keyMaterial,
    HASH_BYTES * 8,
  )
  return new Uint8Array(bits)
}

/**
 * Hashes a plaintext password using Web Crypto PBKDF2-SHA256 (100,000 iterations, 16-byte salt).
 * Format: pbkdf2_sha256$100000$<base64_salt>$<base64_hash>
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const derived = await deriveKey(password, salt, PBKDF2_ITERATIONS)
  return `${ALGORITHM_TAG}$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(derived)}`
}

/**
 * Verifies a plaintext password against a stored PBKDF2-SHA256 hash using constant-time comparison.
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$')
  if (parts.length !== 4) return false

  const [tag, iterStr, saltB64, hashB64] = parts
  if (tag !== ALGORITHM_TAG) return false

  const iterations = Number(iterStr)
  if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 500_000) {
    return false
  }

  try {
    const salt = fromBase64(saltB64)
    const expectedHash = fromBase64(hashB64)
    const derived = await deriveKey(password, salt, iterations)
    return constantTimeEqual(derived, expectedHash)
  } catch {
    return false
  }
}
