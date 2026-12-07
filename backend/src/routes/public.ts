import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../types'
import {
  extractClientIp,
  generateOrderNumber,
  hashClientIp,
  isValidAlgerianMobile,
  normalizeAlgerianPhone,
  normalizeOrderSource,
} from '../lib/helpers'

const MIN_FORM_FILL_MS = 2000
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000
const RATE_LIMIT_MAX_ORDERS = 5

interface ProductRow {
  id: string
  slug: string
  name_fr: string
  name_ar: string
  name_en: string
  description_fr: string
  description_ar: string
  description_en: string
  category: string
  material: string
  heel_height: string | null
  price_dzd: number
  compare_at_price_dzd: number | null
  badge: string
  is_published: number
  is_featured_hero: number
  sort_order: number
}

interface ImageRow {
  id: string
  product_id: string
  r2_key: string
  file_name: string
  mime_type: string
  file_size: number
  color_tag: string | null
  is_cover: number
  display_order: number
}

interface VariantRow {
  id: string
  product_id: string
  color_name_fr: string
  color_name_ar: string
  color_name_en: string
  color_hex: string
  size_eu: number
  stock_quantity: number
}

const createOrderSchema = z.object({
  product_id: z.string().trim().min(1).max(80),
  variant_id: z.string().trim().min(1).max(80),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
  customer_name: z.string().trim().min(3).max(100),
  customer_phone: z.string().trim().min(9).max(24),
  wilaya_code: z.string().trim().min(1).max(4),
  commune: z.string().trim().min(2).max(200),
  delivery_type: z.enum(['stop_desk', 'home']),
  customer_note: z.string().trim().max(500).optional(),
  utm_source: z.string().trim().max(40).optional(),
  website: z.string().optional(),
  form_loaded_at: z.coerce.number().optional(),
})

const trackOrderSchema = z.object({
  order_number: z.string().trim().min(5).max(40),
  customer_phone: z.string().trim().min(9).max(24),
})

function attachMediaUrl(r2Key: string | null | undefined): string | null {
  if (!r2Key) return null
  return `/api/media/${r2Key}`
}

export const publicRoutes = new Hono<AppEnv>()

publicRoutes.get('/store/bootstrap', async (c) => {
  const [productsRes, imagesRes, variantsRes, wilayasRes, settingsRes] = await c.env.DB.batch([
    c.env.DB.prepare(
      'SELECT * FROM products WHERE is_published = 1 ORDER BY sort_order ASC, created_at DESC',
    ),
    c.env.DB.prepare(
      'SELECT pi.* FROM product_images pi INNER JOIN products p ON p.id = pi.product_id WHERE p.is_published = 1 ORDER BY pi.is_cover DESC, pi.display_order ASC',
    ),
    c.env.DB.prepare(
      'SELECT pv.* FROM product_variants pv INNER JOIN products p ON p.id = pv.product_id WHERE p.is_published = 1 ORDER BY pv.color_name_fr ASC, pv.size_eu ASC',
    ),
    c.env.DB.prepare('SELECT * FROM wilayas WHERE is_active = 1 ORDER BY code ASC'),
    c.env.DB.prepare('SELECT * FROM store_settings WHERE id = 1 LIMIT 1'),
  ])

  const products = (productsRes.results ?? []) as unknown as ProductRow[]
  const images = (imagesRes.results ?? []) as unknown as ImageRow[]
  const variants = (variantsRes.results ?? []) as unknown as VariantRow[]

  const imagesByProduct = new Map<string, Array<ImageRow & { url: string }>>()
  for (const img of images) {
    const list = imagesByProduct.get(img.product_id) ?? []
    list.push({ ...img, url: `/api/media/${img.r2_key}` })
    imagesByProduct.set(img.product_id, list)
  }

  const variantsByProduct = new Map<string, VariantRow[]>()
  for (const v of variants) {
    const list = variantsByProduct.get(v.product_id) ?? []
    list.push(v)
    variantsByProduct.set(v.product_id, list)
  }

  const hydratedProducts = products.map((p) => {
    const prodVariants = variantsByProduct.get(p.id) ?? []
    const totalStock = prodVariants.reduce((sum, v) => sum + Math.max(0, v.stock_quantity), 0)
    return {
      ...p,
      is_published: Boolean(p.is_published),
      is_featured_hero: Boolean(p.is_featured_hero),
      total_stock: totalStock,
      images: imagesByProduct.get(p.id) ?? [],
      variants: prodVariants,
    }
  })

  const rawSettings = (settingsRes.results?.[0] ?? null) as Record<string, unknown> | null
  const settings = rawSettings
    ? {
        ...rawSettings,
        hero_url: attachMediaUrl(
          typeof rawSettings.hero_r2_key === 'string' ? rawSettings.hero_r2_key : null,
        ),
        logo_url: attachMediaUrl(
          typeof rawSettings.logo_r2_key === 'string' ? rawSettings.logo_r2_key : null,
        ),
      }
    : null

  return c.json({
    products: hydratedProducts,
    wilayas: wilayasRes.results ?? [],
    settings,
  })
})

publicRoutes.get('/products/:slug', async (c) => {
  const slug = c.req.param('slug').trim()
  if (!slug) return c.json({ error: 'Not found' }, 404)

  const product = await c.env.DB.prepare(
    'SELECT * FROM products WHERE slug = ? AND is_published = 1 LIMIT 1',
  )
    .bind(slug)
    .first<ProductRow>()

  if (!product) {
    return c.json({ error: 'Produit introuvable.' }, 404)
  }

  const [imagesRes, variantsRes] = await c.env.DB.batch([
    c.env.DB.prepare(
      'SELECT * FROM product_images WHERE product_id = ? ORDER BY is_cover DESC, display_order ASC',
    ).bind(product.id),
    c.env.DB.prepare(
      'SELECT * FROM product_variants WHERE product_id = ? ORDER BY color_name_fr ASC, size_eu ASC',
    ).bind(product.id),
  ])

  const images = ((imagesRes.results ?? []) as unknown as ImageRow[]).map((img) => ({
    ...img,
    url: `/api/media/${img.r2_key}`,
  }))
  const variants = (variantsRes.results ?? []) as unknown as VariantRow[]
  const totalStock = variants.reduce((sum, v) => sum + Math.max(0, v.stock_quantity), 0)

  return c.json({
    product: {
      ...product,
      is_published: Boolean(product.is_published),
      is_featured_hero: Boolean(product.is_featured_hero),
      total_stock: totalStock,
      images,
      variants,
    },
  })
})

publicRoutes.post('/orders', async (c) => {
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Requête JSON invalide.' }, 400)
  }

  const parsed = createOrderSchema.safeParse(body)
  if (!parsed.success) {
    return c.json(
      {
        error: 'Veuillez vérifier les informations saisies.',
        issues: parsed.error.flatten().fieldErrors,
      },
      400,
    )
  }

  const data = parsed.data

  // 1. Frictionless bot protection: honeypot + minimum 2s form fill time
  if (data.website && data.website.trim().length > 0) {
    return c.json({ error: 'Votre commande n’a pas pu être validée.' }, 400)
  }
  const loadedAt = data.form_loaded_at ?? 0
  if (!Number.isFinite(loadedAt) || loadedAt <= 0 || Date.now() - loadedAt < MIN_FORM_FILL_MS) {
    return c.json(
      { error: 'Votre commande n’a pas pu être validée. Veuillez réessayer dans quelques secondes.' },
      400,
    )
  }

  // 2. Algerian mobile validation
  const normalizedPhone = normalizeAlgerianPhone(data.customer_phone)
  if (!isValidAlgerianMobile(normalizedPhone)) {
    return c.json(
      { error: 'Numéro algérien invalide (10 chiffres commençant par 05, 06 ou 07).' },
      400,
    )
  }

  // 3. Server-side rate limiting (max 5 orders / 15 min per IP or phone)
  const clientIp = extractClientIp(c.req.raw.headers)
  const ipHash = clientIp ? await hashClientIp(clientIp) : null
  const windowCutoff = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString()

  const recentRow = ipHash
    ? await c.env.DB.prepare(
        'SELECT COUNT(*) AS cnt FROM orders WHERE created_at >= ? AND (customer_phone = ? OR ip_hash = ?)',
      )
        .bind(windowCutoff, normalizedPhone, ipHash)
        .first<{ cnt: number }>()
    : await c.env.DB.prepare(
        'SELECT COUNT(*) AS cnt FROM orders WHERE created_at >= ? AND customer_phone = ?',
      )
        .bind(windowCutoff, normalizedPhone)
        .first<{ cnt: number }>()

  if ((recentRow?.cnt ?? 0) >= RATE_LIMIT_MAX_ORDERS) {
    return c.json(
      {
        error:
          'Trop de commandes ont été passées récemment. Veuillez patienter quelques minutes ou nous contacter sur WhatsApp.',
      },
      429,
    )
  }

  // 4. Authoritative product, variant, and wilaya lookups (NEVER trust client prices)
  const wilayaCode = data.wilaya_code.padStart(2, '0')
  const [product, variant, wilaya] = await Promise.all([
    c.env.DB.prepare(
      'SELECT id, name_fr, price_dzd, is_published FROM products WHERE id = ? LIMIT 1',
    )
      .bind(data.product_id)
      .first<{ id: string; name_fr: string; price_dzd: number; is_published: number }>(),
    c.env.DB.prepare(
      'SELECT id, product_id, color_name_fr, size_eu, stock_quantity FROM product_variants WHERE id = ? AND product_id = ? LIMIT 1',
    )
      .bind(data.variant_id, data.product_id)
      .first<{
        id: string
        product_id: string
        color_name_fr: string
        size_eu: number
        stock_quantity: number
      }>(),
    c.env.DB.prepare(
      'SELECT code, name_fr, stop_desk_price_dzd, home_delivery_price_dzd, is_active FROM wilayas WHERE code = ? LIMIT 1',
    )
      .bind(wilayaCode)
      .first<{
        code: string
        name_fr: string
        stop_desk_price_dzd: number
        home_delivery_price_dzd: number
        is_active: number
      }>(),
  ])

  if (!product || product.is_published !== 1) {
    return c.json({ error: 'Ce produit n’est plus disponible à la commande.' }, 404)
  }
  if (!variant) {
    return c.json({ error: 'Variante couleur / pointure introuvable pour ce produit.' }, 400)
  }
  if (!wilaya || wilaya.is_active !== 1) {
    return c.json({ error: 'La livraison vers cette wilaya est indisponible.' }, 400)
  }

  // 5. Atomic conditional stock decrement (prevents overselling under concurrent traffic)
  const stockUpdate = await c.env.DB.prepare(
    'UPDATE product_variants SET stock_quantity = stock_quantity - ? WHERE id = ? AND product_id = ? AND stock_quantity >= ?',
  )
    .bind(data.quantity, variant.id, product.id, data.quantity)
    .run()

  if ((stockUpdate.meta.changes ?? 0) !== 1) {
    return c.json(
      {
        error: `Stock insuffisant pour « ${product.name_fr} » (${variant.color_name_fr}, T.${variant.size_eu}).`,
      },
      409,
    )
  }

  // 6. Insert order (rollback stock if INSERT fails)
  const orderId = `ord_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
  const orderNumber = generateOrderNumber()
  const subtotalDzd = product.price_dzd * data.quantity
  const deliveryFeeDzd =
    data.delivery_type === 'stop_desk' ? wilaya.stop_desk_price_dzd : wilaya.home_delivery_price_dzd
  const totalDzd = subtotalDzd + deliveryFeeDzd
  const source = normalizeOrderSource(data.utm_source)

  try {
    await c.env.DB.prepare(
      `INSERT INTO orders (
        id, order_number, product_id, variant_id, product_snapshot_name,
        color_name, size_eu, quantity, customer_name, customer_phone,
        wilaya_code, commune, delivery_type, subtotal_dzd, delivery_fee_dzd,
        total_dzd, status, stock_decremented, stock_restored, source, ip_hash, customer_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'nouvelle', 1, 0, ?, ?, ?)`,
    )
      .bind(
        orderId,
        orderNumber,
        product.id,
        variant.id,
        product.name_fr,
        variant.color_name_fr,
        variant.size_eu,
        data.quantity,
        data.customer_name,
        normalizedPhone,
        wilaya.code,
        data.commune,
        data.delivery_type,
        subtotalDzd,
        deliveryFeeDzd,
        totalDzd,
        source,
        ipHash,
        data.customer_note || null,
      )
      .run()
  } catch (err) {
    // Rollback stock decrement if order persistence fails
    await c.env.DB.prepare(
      'UPDATE product_variants SET stock_quantity = stock_quantity + ? WHERE id = ?',
    )
      .bind(data.quantity, variant.id)
      .run()
    console.error('Order insert failed, stock restored:', err)
    return c.json({ error: 'Impossible d’enregistrer votre commande pour le moment.' }, 500)
  }

  return c.json(
    {
      ok: true,
      order: {
        id: orderId,
        order_number: orderNumber,
        product_snapshot_name: product.name_fr,
        color_name: variant.color_name_fr,
        size_eu: variant.size_eu,
        quantity: data.quantity,
        customer_name: data.customer_name,
        customer_phone: normalizedPhone,
        wilaya_code: wilaya.code,
        wilaya_label: `${wilaya.code} - ${wilaya.name_fr}`,
        commune: data.commune,
        delivery_type: data.delivery_type,
        subtotal_dzd: subtotalDzd,
        delivery_fee_dzd: deliveryFeeDzd,
        total_dzd: totalDzd,
        status: 'nouvelle',
        source,
      },
    },
    201,
  )
})

publicRoutes.post('/suivi', async (c) => {
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Requête JSON invalide.' }, 400)
  }

  const parsed = trackOrderSchema.safeParse(body)
  if (!parsed.success) {
    return c.json(
      { error: 'Veuillez saisir votre référence de commande et votre numéro de téléphone.' },
      400,
    )
  }

  const orderNumber = parsed.data.order_number.toUpperCase()
  const phone = normalizeAlgerianPhone(parsed.data.customer_phone)
  if (!isValidAlgerianMobile(phone)) {
    return c.json({ error: 'Numéro de téléphone algérien invalide.' }, 400)
  }

  const order = await c.env.DB.prepare(
    `SELECT
       o.order_number, o.status, o.product_snapshot_name, o.color_name, o.size_eu,
       o.quantity, o.wilaya_code, w.name_fr AS wilaya_name_fr, w.name_ar AS wilaya_name_ar,
       o.delivery_type, o.subtotal_dzd, o.delivery_fee_dzd, o.total_dzd, o.created_at
     FROM orders o
     LEFT JOIN wilayas w ON w.code = o.wilaya_code
     WHERE UPPER(o.order_number) = ? AND o.customer_phone = ?
     LIMIT 1`,
  )
    .bind(orderNumber, phone)
    .first<Record<string, unknown>>()

  if (!order) {
    return c.json(
      { error: 'Aucune commande trouvée avec cette référence et ce numéro de téléphone.' },
      404,
    )
  }

  return c.json({ ok: true, order })
})
