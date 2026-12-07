import { APIError } from 'payload'
import type { Locale } from './i18n'
import {
  ORDER_SOURCE_OPTIONS,
  normalizeOrderSource,
  type OrderSource,
} from './traffic-source'

export { ORDER_SOURCE_OPTIONS, normalizeOrderSource, type OrderSource }

/**
 * Shared order rules: localized error catalogue, traffic-source normalization,
 * size availability semantics, and an in-process keyed lock used to serialize
 * concurrent checkouts for the same product.
 */

export type OrderErrorCode =
  | 'PRODUCT_NOT_FOUND'
  | 'PRODUCT_UNAVAILABLE'
  | 'INVALID_COLOR'
  | 'INVALID_SIZE'
  | 'OUT_OF_STOCK'
  | 'WILAYA_INVALID'
  | 'WILAYA_UNAVAILABLE'
  | 'RATE_LIMITED'
  | 'BOT_SUSPECTED'
  | 'GENERIC'

export interface OrderErrorParams {
  product?: string
  color?: string
  size?: string
  available?: number
}

type MessageBuilder = (p: OrderErrorParams) => string

const MESSAGES: Record<OrderErrorCode, Record<Locale, MessageBuilder>> = {
  PRODUCT_NOT_FOUND: {
    fr: () => 'Un article de votre commande est introuvable. Veuillez actualiser la page.',
    ar: () => 'أحد المنتجات في طلبك غير موجود. يرجى تحديث الصفحة.',
    en: () => 'An item in your order could not be found. Please refresh the page.',
  },
  PRODUCT_UNAVAILABLE: {
    fr: (p) => `« ${p.product} » n’est plus disponible à la commande.`,
    ar: (p) => `«${p.product}» غير متوفر للطلب حاليًا.`,
    en: (p) => `“${p.product}” is no longer available to order.`,
  },
  INVALID_COLOR: {
    fr: (p) => `La couleur « ${p.color} » n’existe pas pour « ${p.product} ».`,
    ar: (p) => `اللون «${p.color}» غير متوفر لـ «${p.product}».`,
    en: (p) => `The colour “${p.color}” is not offered for “${p.product}”.`,
  },
  INVALID_SIZE: {
    fr: (p) => `La pointure ${p.size} n’existe pas pour « ${p.product} ».`,
    ar: (p) => `المقاس ${p.size} غير متوفر لـ «${p.product}».`,
    en: (p) => `Size ${p.size} is not offered for “${p.product}”.`,
  },
  OUT_OF_STOCK: {
    fr: (p) =>
      p.available && p.available > 0
        ? `Stock insuffisant pour « ${p.product} » en pointure ${p.size} : ${p.available} paire(s) disponible(s).`
        : `« ${p.product} » est épuisé en pointure ${p.size}.`,
    ar: (p) =>
      p.available && p.available > 0
        ? `الكمية غير كافية لـ «${p.product}» بمقاس ${p.size}: متوفر ${p.available} فقط.`
        : `«${p.product}» نفد بمقاس ${p.size}.`,
    en: (p) =>
      p.available && p.available > 0
        ? `Only ${p.available} pair(s) of “${p.product}” left in size ${p.size}.`
        : `“${p.product}” is sold out in size ${p.size}.`,
  },
  WILAYA_INVALID: {
    fr: () => 'Veuillez sélectionner une wilaya valide.',
    ar: () => 'يرجى اختيار ولاية صحيحة.',
    en: () => 'Please select a valid Wilaya.',
  },
  WILAYA_UNAVAILABLE: {
    fr: () => 'La livraison vers cette wilaya est momentanément indisponible.',
    ar: () => 'التوصيل إلى هذه الولاية غير متاح حاليًا.',
    en: () => 'Delivery to this Wilaya is temporarily unavailable.',
  },
  RATE_LIMITED: {
    fr: () =>
      'Trop de commandes ont été passées récemment. Veuillez patienter quelques minutes ou nous contacter sur WhatsApp.',
    ar: () => 'تم تسجيل عدد كبير من الطلبات مؤخرًا. يرجى الانتظار بضع دقائق أو التواصل معنا عبر واتساب.',
    en: () =>
      'Too many orders were placed recently. Please wait a few minutes or contact us on WhatsApp.',
  },
  BOT_SUSPECTED: {
    fr: () => 'Votre commande n’a pas pu être validée. Veuillez réessayer dans quelques secondes.',
    ar: () => 'تعذر تأكيد طلبك. يرجى المحاولة مرة أخرى بعد بضع ثوانٍ.',
    en: () => 'Your order could not be validated. Please try again in a few seconds.',
  },
  GENERIC: {
    fr: () => 'Impossible d’enregistrer votre commande pour le moment. Veuillez réessayer.',
    ar: () => 'تعذر تسجيل طلبك حاليًا. يرجى المحاولة مرة أخرى.',
    en: () => 'We could not save your order right now. Please try again.',
  },
}

export function orderErrorMessage(
  code: OrderErrorCode,
  locale: Locale,
  params: OrderErrorParams = {},
): string {
  return (MESSAGES[code] ?? MESSAGES.GENERIC)[locale](params)
}

/**
 * Thrown from Orders collection hooks. The message is French (shown in /admin);
 * `data.orderErrorCode` + `data.orderErrorParams` let the storefront re-localize it.
 */
export class OrderRuleError extends APIError {
  constructor(code: OrderErrorCode, params: OrderErrorParams = {}) {
    super(orderErrorMessage(code, 'fr', params), 400, { orderErrorCode: code, orderErrorParams: params }, true)
  }
}

export function readOrderRuleError(
  err: unknown,
): { code: OrderErrorCode; params: OrderErrorParams } | null {
  if (!err || typeof err !== 'object') return null
  const data = (err as { data?: unknown }).data
  if (!data || typeof data !== 'object') return null
  const code = (data as Record<string, unknown>).orderErrorCode
  if (typeof code !== 'string' || !(code in MESSAGES)) return null
  const params = (data as Record<string, unknown>).orderErrorParams
  return {
    code: code as OrderErrorCode,
    params: params && typeof params === 'object' ? (params as OrderErrorParams) : {},
  }
}

// ---------------------------------------------------------------------------
// Checkout request context
// ---------------------------------------------------------------------------

/**
 * Server-only marker the checkout Server Action passes through Payload's
 * Local API `context`. It cannot be set over REST/GraphQL, so anonymous order
 * creation is only possible through the protected checkout flow.
 */
export const CHECKOUT_CONTEXT_KEY = 'alyriaCheckout'

export interface CheckoutContext {
  verified: true
  source: OrderSource
  ipHash: string | null
}

export function readCheckoutContext(context: unknown): CheckoutContext | null {
  if (!context || typeof context !== 'object') return null
  const value = (context as Record<string, unknown>)[CHECKOUT_CONTEXT_KEY]
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (v.verified !== true) return null
  return {
    verified: true,
    source: normalizeOrderSource(v.source),
    ipHash: typeof v.ipHash === 'string' ? v.ipHash.slice(0, 64) : null,
  }
}

// ---------------------------------------------------------------------------
// Size availability — shared by the storefront mapping and server validation
// ---------------------------------------------------------------------------

/**
 * A size row is "tracked" when it has a numeric quantity. Untracked rows
 * (legacy rows without a quantity) are available while `inStock` is not false
 * and are never decremented.
 */
export function sizeAvailability(row: { inStock?: boolean | null; quantity?: number | null }) {
  const tracked = typeof row.quantity === 'number' && Number.isFinite(row.quantity)
  const quantity = tracked ? Math.max(0, Math.floor(row.quantity as number)) : null
  const available = row.inStock !== false && (quantity === null || quantity > 0)
  return { tracked, quantity, available }
}

// ---------------------------------------------------------------------------
// In-process keyed lock
// ---------------------------------------------------------------------------

const lockChains = new Map<string, Promise<void>>()

async function acquire(key: string): Promise<() => void> {
  const previous = lockChains.get(key) ?? Promise.resolve()
  let release!: () => void
  const current = new Promise<void>((resolve) => {
    release = resolve
  })
  const chained = previous.then(() => current)
  lockChains.set(key, chained)
  await previous
  return () => {
    release()
    if (lockChains.get(key) === chained) lockChains.delete(key)
  }
}

/**
 * Serializes work per key inside this server instance (keys are acquired in a
 * stable order to avoid deadlocks). Used to wrap the whole order create +
 * commit so two simultaneous checkouts of the same product cannot both read
 * the same stock value.
 */
export async function withKeyedLock<T>(keys: string[], fn: () => Promise<T>): Promise<T> {
  const unique = Array.from(new Set(keys)).sort()
  const releases: Array<() => void> = []
  try {
    for (const key of unique) {
      releases.push(await acquire(key))
    }
    return await fn()
  } finally {
    for (const release of releases.reverse()) release()
  }
}
