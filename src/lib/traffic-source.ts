export const ORDER_SOURCE_OPTIONS = [
  { label: 'Instagram', value: 'ig' },
  { label: 'Facebook / Meta', value: 'fb' },
  { label: 'Direct', value: 'direct' },
  { label: 'Autre', value: 'other' },
] as const

export type OrderSource = (typeof ORDER_SOURCE_OPTIONS)[number]['value']

export function normalizeOrderSource(raw: unknown): OrderSource {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase().slice(0, 40) : ''
  if (!value || value === 'direct') return 'direct'
  if (value === 'ig' || value === 'instagram' || value.startsWith('instagram')) return 'ig'
  if (value === 'fb' || value === 'facebook' || value === 'meta' || value.startsWith('facebook')) {
    return 'fb'
  }
  return 'other'
}
