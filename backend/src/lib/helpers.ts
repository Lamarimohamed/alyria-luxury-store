export type OrderSource = 'ig' | 'fb' | 'direct' | 'other'

export function normalizeAlgerianPhone(raw: string): string {
  const digits = raw.replace(/[\s\-().]/g, '')
  if (digits.startsWith('+213') && digits.length === 13) return `0${digits.slice(4)}`
  if (digits.startsWith('00213') && digits.length === 14) return `0${digits.slice(5)}`
  if (digits.startsWith('213') && digits.length === 12) return `0${digits.slice(3)}`
  return digits
}

export function isValidAlgerianMobile(raw: string): boolean {
  return /^(05|06|07)[0-9]{8}$/.test(normalizeAlgerianPhone(raw))
}

export function normalizeOrderSource(raw: unknown): OrderSource {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase().slice(0, 40) : ''
  if (!val || val === 'direct') return 'direct'
  if (val === 'ig' || val === 'instagram' || val.startsWith('instagram')) return 'ig'
  if (val === 'fb' || val === 'facebook' || val === 'meta' || val.startsWith('facebook')) return 'fb'
  return 'other'
}

export function generateOrderNumber(): string {
  const now = new Date()
  const y = String(now.getUTCFullYear()).slice(-2)
  const m = String(now.getUTCMonth() + 1).padStart(2, '0')
  const d = String(now.getUTCDate()).padStart(2, '0')
  const randBytes = crypto.getRandomValues(new Uint8Array(2))
  const hex = Array.from(randBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
  return `ALY-${y}${m}${d}-${hex}`
}

export function extractClientIp(headers: Headers): string | null {
  const cfIp = headers.get('cf-connecting-ip')?.trim()
  if (cfIp) return cfIp
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  const realIp = headers.get('x-real-ip')?.trim()
  return realIp || null
}

export async function hashClientIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(`alyria-cf-rl-v1:${ip.trim().toLowerCase()}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ')
  if (str.includes('"') || str.includes(',') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}
