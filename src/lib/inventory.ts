import type { PayloadRequest } from 'payload'
import type { Product } from '../payload-types'
import { EU_SIZES } from '../collections/Products'
import { OrderRuleError, sizeAvailability } from './order-rules'

/**
 * Server-side order line validation and stock movements for the Orders
 * collection hooks. All reads/writes reuse the hook's `req`, so they join the
 * same Payload transaction as the order write and roll back together.
 */

export const STOCK_UPDATE_CONTEXT_KEY = 'alyriaStockUpdate'

export interface ValidatedOrderLine {
  product: string
  productName: string
  slug: string
  color: string
  size: string
  quantity: number
  unitPrice: number
}

type SizeRow = NonNullable<Product['sizes']>[number]

function relationId(value: unknown): string | null {
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    return id === undefined || id === null || id === '' ? null : String(id)
  }
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return null
}

function normalizeText(value: string): string {
  return value.normalize('NFC').trim().toLowerCase()
}

function clampQuantity(value: unknown): number {
  const n = Math.floor(Number(value ?? 1))
  if (!Number.isFinite(n)) return 1
  return Math.max(1, Math.min(10, n))
}

async function loadProduct(req: PayloadRequest, id: string): Promise<Product | null> {
  try {
    const doc = await req.payload.findByID({
      collection: 'products',
      id,
      depth: 0,
      draft: false,
      overrideAccess: true,
      disableErrors: true,
      req,
    })
    return (doc as Product | null) ?? null
  } catch {
    return null
  }
}

/**
 * Validates every submitted line against the authoritative product record:
 * published state, colour option, EU size option and (optionally) stock for
 * that exact size. Demand for the same product + size across several lines
 * (e.g. two colours in size 38) is aggregated before checking stock.
 */
export async function validateOrderLines(
  req: PayloadRequest,
  rawItems: unknown[],
  options: { checkStock: boolean },
): Promise<ValidatedOrderLine[]> {
  const productCache = new Map<string, Product | null>()
  const lines: ValidatedOrderLine[] = []
  const demand = new Map<string, { quantity: number; row: SizeRow; productName: string }>()

  for (const raw of rawItems) {
    const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    const productId = relationId(item.product)
    if (!productId) throw new OrderRuleError('PRODUCT_NOT_FOUND')

    if (!productCache.has(productId)) {
      productCache.set(productId, await loadProduct(req, productId))
    }
    const product = productCache.get(productId)
    if (!product) throw new OrderRuleError('PRODUCT_NOT_FOUND')

    const productName = product.name
    if (product._status !== 'published') {
      throw new OrderRuleError('PRODUCT_UNAVAILABLE', { product: productName })
    }

    const requestedColor = typeof item.color === 'string' ? item.color : ''
    const matchedColor = (product.colors ?? []).find((c) => {
      const target = normalizeText(requestedColor)
      return (
        !!target &&
        [c.name, c.nameAr, c.nameEn].some((n) => typeof n === 'string' && normalizeText(n) === target)
      )
    })
    if (!matchedColor) {
      throw new OrderRuleError('INVALID_COLOR', {
        product: productName,
        color: requestedColor.slice(0, 60) || '—',
      })
    }

    const requestedSize = typeof item.size === 'string' ? item.size.trim() : String(item.size ?? '')
    const sizeRow = (product.sizes ?? []).find((s) => s.size === requestedSize)
    if (!(EU_SIZES as readonly string[]).includes(requestedSize) || !sizeRow) {
      throw new OrderRuleError('INVALID_SIZE', {
        product: productName,
        size: requestedSize.slice(0, 10) || '—',
      })
    }

    const quantity = clampQuantity(item.quantity)
    lines.push({
      product: product.id,
      productName,
      slug: product.slug ?? '',
      color: matchedColor.name,
      size: requestedSize,
      quantity,
      unitPrice: Number(product.price ?? 0),
    })

    const key = `${product.id}::${requestedSize}`
    const current = demand.get(key)
    demand.set(key, {
      quantity: (current?.quantity ?? 0) + quantity,
      row: sizeRow,
      productName,
    })
  }

  if (options.checkStock) {
    for (const [key, entry] of demand) {
      const availability = sizeAvailability(entry.row)
      const size = key.split('::')[1]
      if (!availability.available) {
        throw new OrderRuleError('OUT_OF_STOCK', { product: entry.productName, size, available: 0 })
      }
      if (availability.tracked && (availability.quantity ?? 0) < entry.quantity) {
        throw new OrderRuleError('OUT_OF_STOCK', {
          product: entry.productName,
          size,
          available: availability.quantity ?? 0,
        })
      }
    }
  }

  return lines
}

interface StockLine {
  product: unknown
  size?: unknown
  quantity?: unknown
}

/**
 * Applies a stock movement for the given order lines.
 * - `direction: -1` (new order): re-reads each product inside the transaction
 *   and refuses to go below zero, so a race that slipped past validation still
 *   aborts the order instead of overselling.
 * - `direction: 1` (cancellation): restores quantities; lines whose product or
 *   size no longer exists are skipped.
 * Returns the slugs of updated products for cache invalidation.
 */
export async function applyStockMovement(
  req: PayloadRequest,
  rawLines: StockLine[],
  direction: -1 | 1,
): Promise<string[]> {
  const perProduct = new Map<string, Map<string, number>>()
  for (const line of rawLines) {
    const productId = relationId(line.product)
    const size = typeof line.size === 'string' ? line.size.trim() : ''
    if (!productId || !size) continue
    const sizes = perProduct.get(productId) ?? new Map<string, number>()
    sizes.set(size, (sizes.get(size) ?? 0) + clampQuantity(line.quantity))
    perProduct.set(productId, sizes)
  }

  const touchedSlugs: string[] = []
  // Flag read by the Products afterChange hook: use tag-only revalidation.
  req.context = { ...(req.context ?? {}), [STOCK_UPDATE_CONTEXT_KEY]: true }

  for (const [productId, sizeDemand] of perProduct) {
    const product = await loadProduct(req, productId)
    if (!product) {
      if (direction === -1) throw new OrderRuleError('PRODUCT_NOT_FOUND')
      continue
    }

    let totalMoved = 0
    const nextSizes = (product.sizes ?? []).map((row) => {
      const qty = sizeDemand.get(row.size)
      if (!qty) return row
      const availability = sizeAvailability(row)
      if (direction === -1) {
        if (!availability.available) {
          throw new OrderRuleError('OUT_OF_STOCK', { product: product.name, size: row.size, available: 0 })
        }
        totalMoved += qty
        if (!availability.tracked) return row
        if ((availability.quantity ?? 0) < qty) {
          throw new OrderRuleError('OUT_OF_STOCK', {
            product: product.name,
            size: row.size,
            available: availability.quantity ?? 0,
          })
        }
        return { ...row, quantity: (availability.quantity ?? 0) - qty }
      }
      if (!availability.tracked) return row
      totalMoved += qty
      return { ...row, quantity: (availability.quantity ?? 0) + qty }
    })

    if (direction === -1) {
      for (const size of sizeDemand.keys()) {
        if (!(product.sizes ?? []).some((row) => row.size === size)) {
          throw new OrderRuleError('INVALID_SIZE', { product: product.name, size })
        }
      }
    }

    if (totalMoved === 0) continue

    const currentStock = Math.max(0, Math.floor(Number(product.stock ?? 0)))
    const nextStock = Math.max(0, currentStock + direction * totalMoved)

    await req.payload.update({
      collection: 'products',
      id: product.id,
      data: {
        sizes: nextSizes,
        stock: nextStock,
        // Keep the publication state exactly as it is (never re-publish a draft).
        _status: product._status ?? 'published',
      },
      depth: 0,
      overrideAccess: true,
      req,
    })
    if (product.slug) touchedSlugs.push(product.slug)
  }

  return touchedSlugs
}
