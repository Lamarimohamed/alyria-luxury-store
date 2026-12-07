'use server'

import { headers } from 'next/headers'
import type { Where } from 'payload'
import { getPayloadClient } from '@/lib/payload'
import { isValidAlgerianMobile, normalizeAlgerianPhone } from '@/lib/format'
import type { Locale } from '@/lib/i18n'
import {
  CHECKOUT_CONTEXT_KEY,
  normalizeOrderSource,
  orderErrorMessage,
  readOrderRuleError,
  withKeyedLock,
  type OrderSource,
} from '@/lib/order-rules'
import {
  MIN_FORM_FILL_MS,
  RATE_LIMIT_MAX_ORDERS,
  RATE_LIMIT_WINDOW_MS,
  extractClientIp,
  hashClientIp,
  isMemoryRateLimited,
  recordMemoryRateLimitHit,
} from '@/lib/rate-limit'

export interface OrderItemInput {
  productId: string
  color: string
  size: string
  quantity: number
}

export interface SubmitCodOrderInput {
  customerName: string
  phone: string
  wilayaId: string
  deliveryType: 'stop-desk' | 'domicile'
  commune: string
  customerNote?: string
  items: OrderItemInput[]
  locale?: Locale
  source?: string
  /** Honeypot field — must remain empty */
  website?: string
  /** Client epoch ms when the checkout form mounted */
  formLoadedAt?: number
}

export interface ConfirmedOrderPayload {
  orderRef: string
  customerName: string
  phone: string
  wilayaLabel: string
  deliveryType: 'stop-desk' | 'domicile'
  commune: string
  productSummary: string
  subtotal: number
  deliveryFee: number
  totalAmount: number
  source: OrderSource
}

export type SubmitCodOrderResult =
  | { ok: true; order: ConfirmedOrderPayload }
  | { ok: false; error: string; fieldErrors?: Record<string, string> }

function resolveLocale(raw: unknown): Locale {
  return raw === 'ar' || raw === 'en' ? raw : 'fr'
}

const VALIDATION_COPY: Record<
  Locale,
  {
    customerName: string
    phone: string
    wilayaId: string
    commune: string
    emptyItems: string
    missingVariant: string
    checkFields: string
  }
> = {
  fr: {
    customerName: 'Veuillez saisir votre nom complet.',
    phone: 'Numéro algérien invalide (10 chiffres commençant par 05, 06 ou 07).',
    wilayaId: 'Veuillez sélectionner votre wilaya.',
    commune: 'Veuillez préciser votre commune ou adresse.',
    emptyItems: 'Veuillez sélectionner au moins un article avant de commander.',
    missingVariant: 'Veuillez choisir la couleur et la pointure pour chaque article.',
    checkFields: 'Veuillez vérifier les informations saisies.',
  },
  ar: {
    customerName: 'يرجى إدخال الاسم الكامل.',
    phone: 'رقم هاتف جزائري غير صالح (10 أرقام تبدأ بـ 05 أو 06 أو 07).',
    wilayaId: 'يرجى اختيار الولاية.',
    commune: 'يرجى كتابة البلدية أو العنوان.',
    emptyItems: 'يرجى اختيار منتج واحد على الأقل قبل الطلب.',
    missingVariant: 'يرجى اختيار اللون والمقاس لكل منتج.',
    checkFields: 'يرجى التحقق من المعلومات المدخلة.',
  },
  en: {
    customerName: 'Please enter your full name.',
    phone: 'Invalid Algerian mobile number (10 digits starting with 05, 06, or 07).',
    wilayaId: 'Please select your Wilaya.',
    commune: 'Please enter your commune or address.',
    emptyItems: 'Please select at least one item before ordering.',
    missingVariant: 'Please select a colour and size for each item.',
    checkFields: 'Please check the highlighted fields.',
  },
}

export async function submitCodOrder(
  rawInput: SubmitCodOrderInput,
): Promise<SubmitCodOrderResult> {
  const locale = resolveLocale(rawInput?.locale)
  const copy = VALIDATION_COPY[locale]

  // 1. Frictionless bot protection: honeypot + minimum form-fill timing (>= 2s)
  const honeypot = String(rawInput?.website ?? '').trim()
  if (honeypot.length > 0) {
    return { ok: false, error: orderErrorMessage('BOT_SUSPECTED', locale) }
  }

  const formLoadedAt = Number(rawInput?.formLoadedAt ?? 0)
  const elapsedMs = Date.now() - formLoadedAt
  if (!Number.isFinite(formLoadedAt) || formLoadedAt <= 0 || elapsedMs < MIN_FORM_FILL_MS) {
    return { ok: false, error: orderErrorMessage('BOT_SUSPECTED', locale) }
  }

  // 2. Field validation & allowlisting
  const fieldErrors: Record<string, string> = {}

  const customerName = String(rawInput?.customerName ?? '').trim()
  const phoneNormalized = normalizeAlgerianPhone(String(rawInput?.phone ?? ''))
  const wilayaId = String(rawInput?.wilayaId ?? '').trim()
  const deliveryType =
    rawInput?.deliveryType === 'stop-desk' ? 'stop-desk' : 'domicile'
  const commune = String(rawInput?.commune ?? '').trim()
  const customerNote = String(rawInput?.customerNote ?? '').trim().slice(0, 500)
  const source = normalizeOrderSource(rawInput?.source)

  if (customerName.length < 3 || customerName.length > 100) {
    fieldErrors.customerName = copy.customerName
  }
  if (!isValidAlgerianMobile(phoneNormalized)) {
    fieldErrors.phone = copy.phone
  }
  if (!wilayaId) {
    fieldErrors.wilayaId = copy.wilayaId
  }
  if (commune.length < 2 || commune.length > 200) {
    fieldErrors.commune = copy.commune
  }

  const rawItems = Array.isArray(rawInput?.items) ? rawInput.items : []
  if (rawItems.length === 0 || rawItems.length > 20) {
    return { ok: false, error: copy.emptyItems }
  }

  const sanitizedItems = rawItems.map((item) => ({
    product: String(item.productId ?? '').trim(),
    color: String(item.color ?? '').trim().slice(0, 60),
    size: String(item.size ?? '').trim().slice(0, 10),
    quantity: Math.max(1, Math.min(10, Math.floor(Number(item.quantity ?? 1)))),
  }))

  if (sanitizedItems.some((item) => !item.product || !item.color || !item.size)) {
    return { ok: false, error: copy.missingVariant }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: copy.checkFields,
      fieldErrors,
    }
  }

  // 3. Server-side rate limiting per IP & phone (max 5 orders / 15 min)
  const requestHeaders = await headers()
  const clientIp = extractClientIp(requestHeaders)
  const ipHash = clientIp ? hashClientIp(clientIp) : null
  const memoryKeys = [`phone:${phoneNormalized}`, ...(ipHash ? [`ip:${ipHash}`] : [])]

  if (isMemoryRateLimited(memoryKeys)) {
    return { ok: false, error: orderErrorMessage('RATE_LIMITED', locale) }
  }

  try {
    const payload = await getPayloadClient()

    const windowStartIso = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString()
    const rateLimitOr: Where[] = [{ phone: { equals: phoneNormalized } }]
    if (ipHash) {
      rateLimitOr.push({ ipHash: { equals: ipHash } })
    }

    const recentOrders = await payload.count({
      collection: 'orders',
      overrideAccess: true,
      where: {
        and: [
          { createdAt: { greater_than_equal: windowStartIso } },
          { or: rateLimitOr },
        ],
      },
    })

    if (recentOrders.totalDocs >= RATE_LIMIT_MAX_ORDERS) {
      return { ok: false, error: orderErrorMessage('RATE_LIMITED', locale) }
    }

    // Serialize concurrent checkouts touching the same product(s) inside this instance.
    const lockKeys = sanitizedItems.map((item) => `product:${item.product}`)
    const created = await withKeyedLock(lockKeys, () =>
      // Anonymous public create with overrideAccess: false enforces collection access,
      // field-level access, server-side variant/stock validation, and atomic decrement.
      payload.create({
        collection: 'orders',
        overrideAccess: false,
        context: {
          [CHECKOUT_CONTEXT_KEY]: {
            verified: true,
            source,
            ipHash,
          },
        },
        data: {
          status: 'nouvelle',
          customerName,
          phone: phoneNormalized,
          wilaya: wilayaId,
          deliveryType,
          commune,
          items: sanitizedItems,
          ...(customerNote ? { customerNote } : {}),
        },
      }),
    )

    recordMemoryRateLimitHit(memoryKeys)

    return {
      ok: true,
      order: {
        orderRef: String(created.orderRef ?? ''),
        customerName: String(created.customerName ?? customerName),
        phone: String(created.phone ?? phoneNormalized),
        wilayaLabel: String(created.wilayaLabel ?? ''),
        deliveryType:
          created.deliveryType === 'stop-desk' ? 'stop-desk' : 'domicile',
        commune: String(created.commune ?? commune),
        productSummary: String(created.productSummary ?? ''),
        subtotal: Number(created.subtotal ?? 0),
        deliveryFee: Number(created.deliveryFee ?? 0),
        totalAmount: Number(created.totalAmount ?? 0),
        source,
      },
    }
  } catch (err) {
    const ruleError = readOrderRuleError(err)
    if (ruleError) {
      return {
        ok: false,
        error: orderErrorMessage(ruleError.code, locale, ruleError.params),
      }
    }
    return { ok: false, error: orderErrorMessage('GENERIC', locale) }
  }
}

export interface TrackedOrderResult {
  ok: true
  order: {
    orderRef: string
    status: 'nouvelle' | 'confirmee' | 'expediee' | 'livree' | 'annulee'
    wilayaLabel: string
    deliveryType: 'stop-desk' | 'domicile'
    productSummary: string
    totalAmount: number
    createdAt: string
  }
}

export async function trackCodOrder(input: {
  orderRef: string
  phone: string
}): Promise<TrackedOrderResult | { ok: false; error: string }> {
  const orderRef = String(input?.orderRef ?? '').trim().toUpperCase()
  const phone = normalizeAlgerianPhone(String(input?.phone ?? ''))

  if (!orderRef || orderRef.length < 5) {
    return { ok: false, error: 'Veuillez saisir votre référence de commande (ex: ALY-...).' }
  }
  if (!isValidAlgerianMobile(phone)) {
    return { ok: false, error: 'Veuillez saisir le numéro de téléphone utilisé lors de la commande.' }
  }

  try {
    const payload = await getPayloadClient()
    // Orders.read is admin-only; this server lookup requires exact match on both orderRef AND phone
    // and returns only non-sensitive delivery tracking fields.
    const result = await payload.find({
      collection: 'orders',
      overrideAccess: true,
      where: {
        and: [
          { orderRef: { equals: orderRef } },
          { phone: { equals: phone } },
        ],
      },
      limit: 1,
      depth: 0,
    })

    const doc = result.docs[0]
    if (!doc) {
      return {
        ok: false,
        error: 'Aucune commande trouvée avec cette référence et ce numéro de téléphone.',
      }
    }

    return {
      ok: true,
      order: {
        orderRef: String(doc.orderRef ?? orderRef),
        status: (String(doc.status ?? 'nouvelle') as TrackedOrderResult['order']['status']),
        wilayaLabel: String(doc.wilayaLabel ?? ''),
        deliveryType: doc.deliveryType === 'stop-desk' ? 'stop-desk' : 'domicile',
        productSummary: String(doc.productSummary ?? ''),
        totalAmount: Number(doc.totalAmount ?? 0),
        createdAt: String(doc.createdAt ?? ''),
      },
    }
  } catch {
    return { ok: false, error: 'Erreur lors de la recherche de votre commande.' }
  }
}
