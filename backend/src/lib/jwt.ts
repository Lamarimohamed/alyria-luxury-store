import type { AdminUserPayload } from '../types'
import { constantTimeEqual } from './password'

export const SESSION_COOKIE_NAME = 'alyria_admin_session'
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 days

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlDecode(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
}

export async function signAdminJwt(
  params: { sub: string; email: string },
  secret: string,
  ttlSeconds = SESSION_TTL_SECONDS,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  const header = { alg: 'HS256', typ: 'JWT' }
  const payload: AdminUserPayload = {
    sub: params.sub,
    email: params.email,
    role: 'admin',
    iat: now,
    exp: now + ttlSeconds,
  }

  const encoder = new TextEncoder()
  const headerPart = base64UrlEncode(encoder.encode(JSON.stringify(header)))
  const payloadPart = base64UrlEncode(encoder.encode(JSON.stringify(payload)))
  const signingInput = `${headerPart}.${payloadPart}`

  const key = await importHmacKey(secret)
  const signature = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encoder.encode(signingInput)),
  )

  return `${signingInput}.${base64UrlEncode(signature)}`
}

export async function verifyAdminJwt(
  token: string,
  secret: string,
): Promise<AdminUserPayload | null> {
  const parts = token.split('.')
  if (parts.length !== 3) return null

  const [headerPart, payloadPart, sigPart] = parts
  try {
    const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(headerPart))) as {
      alg?: string
      typ?: string
    }
    if (header.alg !== 'HS256') return null

    const key = await importHmacKey(secret)
    const expectedSig = new Uint8Array(
      await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${headerPart}.${payloadPart}`)),
    )
    const actualSig = base64UrlDecode(sigPart)
    if (!constantTimeEqual(expectedSig, actualSig)) return null

    const payload = JSON.parse(
      new TextDecoder().decode(base64UrlDecode(payloadPart)),
    ) as Partial<AdminUserPayload>

    const now = Math.floor(Date.now() / 1000)
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      payload.role !== 'admin' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= now
    ) {
      return null
    }

    return payload as AdminUserPayload
  } catch {
    return null
  }
}

export function buildSessionCookie(token: string, maxAge = SESSION_TTL_SECONDS): string {
  return `${SESSION_COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`
}

export function buildClearSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`
}

export function parseCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null
  const pairs = cookieHeader.split(';')
  for (const pair of pairs) {
    const idx = pair.indexOf('=')
    if (idx === -1) continue
    const key = pair.slice(0, idx).trim()
    if (key === name) {
      return pair.slice(idx + 1).trim()
    }
  }
  return null
}
