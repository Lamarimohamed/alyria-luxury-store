import crypto from 'crypto'

export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000 // 15 minutes
export const RATE_LIMIT_MAX_ORDERS = 5
export const MIN_FORM_FILL_MS = 2000 // 2 seconds

const buckets = new Map<string, number[]>()

function pruneBucket(key: string, now: number): number[] {
  const cutoff = now - RATE_LIMIT_WINDOW_MS
  const existing = buckets.get(key)
  if (!existing) return []
  const recent = existing.filter((ts) => ts > cutoff)
  if (recent.length === 0) {
    buckets.delete(key)
  } else {
    buckets.set(key, recent)
  }
  return recent
}

export function isMemoryRateLimited(keys: string[]): boolean {
  const now = Date.now()
  for (const key of keys) {
    if (!key) continue
    const recent = pruneBucket(key, now)
    if (recent.length >= RATE_LIMIT_MAX_ORDERS) {
      return true
    }
  }
  return false
}

export function recordMemoryRateLimitHit(keys: string[]): void {
  const now = Date.now()
  for (const key of keys) {
    if (!key) continue
    const recent = pruneBucket(key, now)
    recent.push(now)
    buckets.set(key, recent)
  }
  // Prevent unbounded growth under synthetic traffic
  if (buckets.size > 5000) {
    for (const key of buckets.keys()) {
      pruneBucket(key, now)
    }
  }
}

export function extractClientIp(requestHeaders: Headers): string | null {
  const cfIp = requestHeaders.get('cf-connecting-ip')?.trim()
  if (cfIp) return cfIp

  const forwarded = requestHeaders.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }

  const realIp = requestHeaders.get('x-real-ip')?.trim()
  if (realIp) return realIp

  return null
}

export function hashClientIp(ip: string): string {
  return crypto
    .createHash('sha256')
    .update(`alyria-cod-rl-v1:${ip.trim().toLowerCase()}`)
    .digest('hex')
}
