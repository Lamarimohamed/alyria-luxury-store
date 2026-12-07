import { Hono } from 'hono'
import { z } from 'zod'
import type { AppEnv } from '../types'
import { requireAdmin } from '../middleware/auth'
import { escapeCsvCell, slugify } from '../lib/helpers'

const ALLOWED_IMAGE_MIME: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
}
const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB

const categoryEnum = z.enum(['bottines', 'bottes-hautes', 'chelsea', 'sabots-mules'])
const materialEnum = z.enum(['cuir', 'daim', 'cuir-daim'])
const badgeEnum = z.enum(['none', 'nouveau', 'semelle-rouge', 'edition-limitee'])
const orderStatusEnum = z.enum(['nouvelle', 'confirmee', 'expediee', 'livree', 'annulee'])

const variantInputSchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  color_name_fr: z.string().trim().min(1).max(60),
  color_name_ar: z.string().trim().max(60).default(''),
  color_name_en: z.string().trim().max(60).default(''),
  color_hex: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).default('#141414'),
  size_eu: z.coerce.number().int().min(36).max(41),
  stock_quantity: z.coerce.number().int().min(0).max(10_000),
})

const createProductSchema = z.object({
  slug: z.string().trim().min(2).max(100).optional(),
  name_fr: z.string().trim().min(2).max(160),
  name_ar: z.string().trim().max(160).default(''),
  name_en: z.string().trim().max(160).default(''),
  description_fr: z.string().trim().max(4000).default(''),
  description_ar: z.string().trim().max(4000).default(''),
  description_en: z.string().trim().max(4000).default(''),
  category: categoryEnum,
  material: materialEnum.default('cuir'),
  heel_height: z.string().trim().max(40).nullable().optional(),
  price_dzd: z.coerce.number().int().positive().max(10_000_000),
  compare_at_price_dzd: z.coerce.number().int().min(0).max(10_000_000).nullable().optional(),
  badge: badgeEnum.default('none'),
  is_published: z.boolean().default(false),
  is_featured_hero: z.boolean().default(false),
  sort_order: z.coerce.number().int().min(0).max(100_000).default(0),
  variants: z.array(variantInputSchema).max(100).optional(),
})

const updateProductSchema = createProductSchema.omit({ variants: true }).partial()

const reorderSchema = z.object({
  order: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        sort_order: z.coerce.number().int().min(0).max(100_000),
      }),
    )
    .min(1)
    .max(500),
})

const updateOrderSchema = z.object({
  status: orderStatusEnum.optional(),
  admin_notes: z.string().trim().max(2000).nullable().optional(),
})

const updateWilayaSchema = z.object({
  stop_desk_price_dzd: z.coerce.number().int().min(0).max(100_000).optional(),
  home_delivery_price_dzd: z.coerce.number().int().min(0).max(100_000).optional(),
  is_active: z.boolean().optional(),
})

const updateSettingsSchema = z.object({
  announcement_fr: z.string().trim().min(1).max(240).optional(),
  announcement_ar: z.string().trim().max(240).optional(),
  announcement_en: z.string().trim().max(240).optional(),
  hero_eyebrow_fr: z.string().trim().max(120).optional(),
  hero_eyebrow_ar: z.string().trim().max(120).optional(),
  hero_eyebrow_en: z.string().trim().max(120).optional(),
  hero_title_fr: z.string().trim().min(1).max(160).optional(),
  hero_title_ar: z.string().trim().max(160).optional(),
  hero_title_en: z.string().trim().max(160).optional(),
  hero_subtitle_fr: z.string().trim().max(600).optional(),
  hero_subtitle_ar: z.string().trim().max(600).optional(),
  hero_subtitle_en: z.string().trim().max(600).optional(),
  hero_cta_fr: z.string().trim().max(80).optional(),
  hero_cta_ar: z.string().trim().max(80).optional(),
  hero_cta_en: z.string().trim().max(80).optional(),
  whatsapp_number: z.string().trim().min(8).max(24).optional(),
  instagram_url: z.string().trim().url().max(240).optional(),
  email: z.string().trim().email().max(160).optional(),
  meta_pixel_id: z
    .string()
    .trim()
    .regex(/^\d{5,20}$/, 'Meta Pixel ID must be 5–20 digits')
    .nullable()
    .or(z.literal(''))
    .optional(),
})

export const adminRoutes = new Hono<AppEnv>()

// Protect EVERY /api/admin/* endpoint
adminRoutes.use('*', requireAdmin)

// ---------------------------------------------------------------------------
// 1. Overview KPIs
// ---------------------------------------------------------------------------
adminRoutes.get('/overview', async (c) => {
  const [statusRows, sourceRows, productStats, lowStockRow] = await c.env.DB.batch([
    c.env.DB.prepare(
      'SELECT status, COUNT(*) AS count, COALESCE(SUM(total_dzd), 0) AS revenue_dzd FROM orders GROUP BY status',
    ),
    c.env.DB.prepare('SELECT source, COUNT(*) AS count FROM orders GROUP BY source'),
    c.env.DB.prepare(
      'SELECT COUNT(*) AS total, SUM(CASE WHEN is_published = 1 THEN 1 ELSE 0 END) AS published FROM products',
    ),
    c.env.DB.prepare(
      'SELECT COUNT(*) AS low_stock_variants FROM product_variants WHERE stock_quantity <= 2',
    ),
  ])

  const byStatus: Record<string, { count: number; revenue_dzd: number }> = {}
  let totalOrders = 0
  let activeRevenueDzd = 0

  for (const row of (statusRows.results ?? []) as Array<{
    status: string
    count: number
    revenue_dzd: number
  }>) {
    byStatus[row.status] = { count: row.count, revenue_dzd: row.revenue_dzd }
    totalOrders += row.count
    if (row.status !== 'annulee') {
      activeRevenueDzd += row.revenue_dzd
    }
  }

  const bySource: Record<string, number> = {}
  for (const row of (sourceRows.results ?? []) as Array<{ source: string; count: number }>) {
    bySource[row.source] = row.count
  }

  const prodRow = (productStats.results?.[0] ?? {}) as { total?: number; published?: number }
  const lowStock = (lowStockRow.results?.[0] ?? {}) as { low_stock_variants?: number }

  return c.json({
    kpis: {
      total_orders: totalOrders,
      active_revenue_dzd: activeRevenueDzd,
      delivered_revenue_dzd: byStatus.livree?.revenue_dzd ?? 0,
      new_orders: byStatus.nouvelle?.count ?? 0,
      orders_by_status: byStatus,
      orders_by_source: bySource,
      total_products: prodRow.total ?? 0,
      published_products: prodRow.published ?? 0,
      low_stock_variants: lowStock.low_stock_variants ?? 0,
    },
  })
})

// ---------------------------------------------------------------------------
// 2. Products CRUD + Reorder + Variants + Hybrid D1/R2 Media Upload
// ---------------------------------------------------------------------------
adminRoutes.get('/products', async (c) => {
  const [productsRes, imagesRes, variantsRes] = await c.env.DB.batch([
    c.env.DB.prepare('SELECT * FROM products ORDER BY sort_order ASC, created_at DESC'),
    c.env.DB.prepare('SELECT * FROM product_images ORDER BY is_cover DESC, display_order ASC'),
    c.env.DB.prepare('SELECT * FROM product_variants ORDER BY color_name_fr ASC, size_eu ASC'),
  ])

  const imagesByProduct = new Map<string, Array<Record<string, unknown>>>()
  for (const img of (imagesRes.results ?? []) as Array<Record<string, unknown>>) {
    const pid = String(img.product_id)
    const list = imagesByProduct.get(pid) ?? []
    list.push({ ...img, url: `/api/media/${String(img.r2_key)}` })
    imagesByProduct.set(pid, list)
  }

  const variantsByProduct = new Map<string, Array<Record<string, unknown>>>()
  for (const v of (variantsRes.results ?? []) as Array<Record<string, unknown>>) {
    const pid = String(v.product_id)
    const list = variantsByProduct.get(pid) ?? []
    list.push(v)
    variantsByProduct.set(pid, list)
  }

  const products = ((productsRes.results ?? []) as Array<Record<string, unknown>>).map((p) => {
    const pid = String(p.id)
    return {
      ...p,
      is_published: Boolean(p.is_published),
      is_featured_hero: Boolean(p.is_featured_hero),
      images: imagesByProduct.get(pid) ?? [],
      variants: variantsByProduct.get(pid) ?? [],
    }
  })

  return c.json({ products })
})

adminRoutes.post('/products', async (c) => {
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON payload.' }, 400)
  }

  const parsed = createProductSchema.safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Invalid product data.', issues: parsed.error.flatten().fieldErrors }, 400)
  }

  const d = parsed.data
  const id = `prod_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
  const slug = slugify(d.slug || d.name_fr) || id

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO products (
        id, slug, name_fr, name_ar, name_en, description_fr, description_ar, description_en,
        category, material, heel_height, price_dzd, compare_at_price_dzd, badge,
        is_published, is_featured_hero, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      id,
      slug,
      d.name_fr,
      d.name_ar,
      d.name_en,
      d.description_fr,
      d.description_ar,
      d.description_en,
      d.category,
      d.material,
      d.heel_height ?? null,
      d.price_dzd,
      d.compare_at_price_dzd ?? null,
      d.badge,
      d.is_published ? 1 : 0,
      d.is_featured_hero ? 1 : 0,
      d.sort_order,
    ),
  ]

  if (d.variants && d.variants.length > 0) {
    for (const v of d.variants) {
      const vid = v.id || `var_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
      statements.push(
        c.env.DB.prepare(
          `INSERT INTO product_variants (
            id, product_id, color_name_fr, color_name_ar, color_name_en, color_hex, size_eu, stock_quantity
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(
          vid,
          id,
          v.color_name_fr,
          v.color_name_ar,
          v.color_name_en,
          v.color_hex,
          v.size_eu,
          v.stock_quantity,
        ),
      )
    }
  }

  try {
    await c.env.DB.batch(statements)
  } catch (err) {
    const msg = err instanceof Error && err.message.includes('UNIQUE')
      ? 'Un produit avec ce slug ou cette variante existe déjà.'
      : 'Impossible de créer le produit.'
    return c.json({ error: msg }, 409)
  }

  return c.json({ ok: true, id, slug }, 201)
})

adminRoutes.post('/products/reorder', async (c) => {
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON payload.' }, 400)
  }

  const parsed = reorderSchema.safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Invalid reorder payload.' }, 400)
  }

  const statements = parsed.data.order.map((item) =>
    c.env.DB.prepare(
      "UPDATE products SET sort_order = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?",
    ).bind(item.sort_order, item.id),
  )

  await c.env.DB.batch(statements)
  return c.json({ ok: true })
})

adminRoutes.patch('/products/:id', async (c) => {
  const id = c.req.param('id')
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON payload.' }, 400)
  }

  const parsed = updateProductSchema.safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Invalid product update.', issues: parsed.error.flatten().fieldErrors }, 400)
  }

  const d = parsed.data
  const sets: string[] = []
  const values: unknown[] = []

  const add = (col: string, val: unknown) => {
    sets.push(`${col} = ?`)
    values.push(val)
  }

  if (d.slug !== undefined) add('slug', slugify(d.slug))
  if (d.name_fr !== undefined) add('name_fr', d.name_fr)
  if (d.name_ar !== undefined) add('name_ar', d.name_ar)
  if (d.name_en !== undefined) add('name_en', d.name_en)
  if (d.description_fr !== undefined) add('description_fr', d.description_fr)
  if (d.description_ar !== undefined) add('description_ar', d.description_ar)
  if (d.description_en !== undefined) add('description_en', d.description_en)
  if (d.category !== undefined) add('category', d.category)
  if (d.material !== undefined) add('material', d.material)
  if (d.heel_height !== undefined) add('heel_height', d.heel_height)
  if (d.price_dzd !== undefined) add('price_dzd', d.price_dzd)
  if (d.compare_at_price_dzd !== undefined) add('compare_at_price_dzd', d.compare_at_price_dzd)
  if (d.badge !== undefined) add('badge', d.badge)
  if (d.is_published !== undefined) add('is_published', d.is_published ? 1 : 0)
  if (d.is_featured_hero !== undefined) add('is_featured_hero', d.is_featured_hero ? 1 : 0)
  if (d.sort_order !== undefined) add('sort_order', d.sort_order)

  if (sets.length === 0) {
    return c.json({ error: 'No fields to update.' }, 400)
  }

  sets.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')")
  values.push(id)

  try {
    const res = await c.env.DB.prepare(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`)
      .bind(...values)
      .run()
    if ((res.meta.changes ?? 0) === 0) {
      return c.json({ error: 'Produit introuvable.' }, 404)
    }
  } catch {
    return c.json({ error: 'Conflit de slug ou données invalides.' }, 409)
  }

  return c.json({ ok: true })
})

adminRoutes.delete('/products/:id', async (c) => {
  const id = c.req.param('id')

  const imagesRes = await c.env.DB.prepare(
    'SELECT r2_key FROM product_images WHERE product_id = ?',
  )
    .bind(id)
    .all<{ r2_key: string }>()

  try {
    const del = await c.env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id).run()
    if ((del.meta.changes ?? 0) === 0) {
      return c.json({ error: 'Produit introuvable.' }, 404)
    }
  } catch {
    return c.json(
      {
        error:
          'Impossible de supprimer un produit lié à des commandes existantes. Dépubliez-le plutôt.',
      },
      409,
    )
  }

  const keys = (imagesRes.results ?? []).map((r) => r.r2_key)
  if (keys.length > 0) {
    await Promise.allSettled(keys.map((k) => c.env.MEDIA_BUCKET.delete(k)))
  }

  return c.json({ ok: true })
})

adminRoutes.put('/products/:id/variants', async (c) => {
  const productId = c.req.param('id')
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON payload.' }, 400)
  }

  const parsed = z.object({ variants: z.array(variantInputSchema).max(100) }).safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Invalid variants payload.', issues: parsed.error.flatten().fieldErrors }, 400)
  }

  const exists = await c.env.DB.prepare('SELECT id FROM products WHERE id = ? LIMIT 1')
    .bind(productId)
    .first()
  if (!exists) return c.json({ error: 'Produit introuvable.' }, 404)

  const statements = parsed.data.variants.map((v) => {
    const vid = v.id || `var_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
    return c.env.DB.prepare(
      `INSERT INTO product_variants (
        id, product_id, color_name_fr, color_name_ar, color_name_en, color_hex, size_eu, stock_quantity
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(product_id, color_name_fr, size_eu) DO UPDATE SET
        color_name_ar = excluded.color_name_ar,
        color_name_en = excluded.color_name_en,
        color_hex = excluded.color_hex,
        stock_quantity = excluded.stock_quantity`,
    ).bind(
      vid,
      productId,
      v.color_name_fr,
      v.color_name_ar,
      v.color_name_en,
      v.color_hex,
      v.size_eu,
      v.stock_quantity,
    )
  })

  if (statements.length > 0) {
    await c.env.DB.batch(statements)
  }

  const updated = await c.env.DB.prepare(
    'SELECT * FROM product_variants WHERE product_id = ? ORDER BY color_name_fr ASC, size_eu ASC',
  )
    .bind(productId)
    .all()

  return c.json({ ok: true, variants: updated.results ?? [] })
})

adminRoutes.post('/products/:id/images', async (c) => {
  const productId = c.req.param('id')
  const product = await c.env.DB.prepare('SELECT id FROM products WHERE id = ? LIMIT 1')
    .bind(productId)
    .first()
  if (!product) return c.json({ error: 'Produit introuvable.' }, 404)

  const formData = await c.req.formData()
  const file = formData.get('file')
  if (!(file instanceof File)) {
    return c.json({ error: 'Fichier image requis (champ "file").' }, 400)
  }

  const ext = ALLOWED_IMAGE_MIME[file.type]
  if (!ext) {
    return c.json({ error: 'Format non supporté. Utilisez WebP, JPEG ou PNG.' }, 400)
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    return c.json({ error: 'Taille image invalide (max 5 Mo).' }, 400)
  }

  const colorTagRaw = formData.get('color_tag')
  const colorTag = typeof colorTagRaw === 'string' && colorTagRaw.trim() ? colorTagRaw.trim().slice(0, 60) : null
  const isCover = formData.get('is_cover') === '1' || formData.get('is_cover') === 'true'
  const displayOrder = Math.max(0, Number(formData.get('display_order') ?? 0) || 0)

  const imageId = `img_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`
  const r2Key = `products/${productId}/${crypto.randomUUID()}.${ext}`

  // Step 1: Upload to R2 first
  await c.env.MEDIA_BUCKET.put(r2Key, file.stream(), {
    httpMetadata: {
      contentType: file.type,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  })

  // Step 2: Insert metadata into D1 — rollback R2 object immediately if D1 fails
  try {
    const statements: D1PreparedStatement[] = []
    if (isCover) {
      statements.push(
        c.env.DB.prepare('UPDATE product_images SET is_cover = 0 WHERE product_id = ?').bind(
          productId,
        ),
      )
    }
    statements.push(
      c.env.DB.prepare(
        `INSERT INTO product_images (
          id, product_id, r2_key, file_name, mime_type, file_size, color_tag, is_cover, display_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        imageId,
        productId,
        r2Key,
        file.name.slice(0, 180) || `${imageId}.${ext}`,
        file.type,
        file.size,
        colorTag,
        isCover ? 1 : 0,
        displayOrder,
      ),
    )
    await c.env.DB.batch(statements)
  } catch (err) {
    await c.env.MEDIA_BUCKET.delete(r2Key)
    console.error('D1 image metadata insert failed, rolled back R2 object:', err)
    return c.json({ error: 'Erreur lors de l’enregistrement de l’image.' }, 500)
  }

  return c.json(
    {
      ok: true,
      image: {
        id: imageId,
        product_id: productId,
        r2_key: r2Key,
        url: `/api/media/${r2Key}`,
        file_name: file.name,
        mime_type: file.type,
        file_size: file.size,
        color_tag: colorTag,
        is_cover: isCover,
        display_order: displayOrder,
      },
    },
    201,
  )
})

adminRoutes.patch('/products/:id/images/:imageId/cover', async (c) => {
  const productId = c.req.param('id')
  const imageId = c.req.param('imageId')

  const existing = await c.env.DB.prepare(
    'SELECT id FROM product_images WHERE id = ? AND product_id = ? LIMIT 1',
  )
    .bind(imageId, productId)
    .first()

  if (!existing) {
    return c.json({ error: 'Image introuvable.' }, 404)
  }

  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE product_images SET is_cover = 0 WHERE product_id = ?').bind(productId),
    c.env.DB.prepare('UPDATE product_images SET is_cover = 1 WHERE id = ? AND product_id = ?').bind(
      imageId,
      productId,
    ),
  ])

  return c.json({ ok: true })
})

adminRoutes.delete('/products/:id/images/:imageId', async (c) => {
  const productId = c.req.param('id')
  const imageId = c.req.param('imageId')

  const existing = await c.env.DB.prepare(
    'SELECT id, r2_key FROM product_images WHERE id = ? AND product_id = ? LIMIT 1',
  )
    .bind(imageId, productId)
    .first<{ id: string; r2_key: string }>()

  if (!existing) {
    return c.json({ error: 'Image introuvable.' }, 404)
  }

  await c.env.DB.prepare('DELETE FROM product_images WHERE id = ?').bind(imageId).run()
  await c.env.MEDIA_BUCKET.delete(existing.r2_key)

  return c.json({ ok: true })
})

// ---------------------------------------------------------------------------
// 3. Orders Management + Auto-Restock on Cancel + Paginated CSV Export
// ---------------------------------------------------------------------------
adminRoutes.get('/orders', async (c) => {
  const status = c.req.query('status')?.trim()
  const wilaya = c.req.query('wilaya_code')?.trim()
  const source = c.req.query('source')?.trim()
  const q = c.req.query('q')?.trim()
  const page = Math.max(1, Number(c.req.query('page') ?? 1) || 1)
  const limit = Math.min(100, Math.max(1, Number(c.req.query('limit') ?? 50) || 50))
  const offset = (page - 1) * limit

  const clauses: string[] = []
  const bindings: unknown[] = []

  if (status) {
    clauses.push('o.status = ?')
    bindings.push(status)
  }
  if (wilaya) {
    clauses.push('o.wilaya_code = ?')
    bindings.push(wilaya.padStart(2, '0'))
  }
  if (source) {
    clauses.push('o.source = ?')
    bindings.push(source)
  }
  if (q) {
    clauses.push('(o.order_number LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ?)')
    const like = `%${q}%`
    bindings.push(like, like, like)
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''

  const [countRes, rowsRes] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT COUNT(*) AS total FROM orders o ${whereSql}`).bind(...bindings),
    c.env.DB.prepare(
      `SELECT o.*, w.name_fr AS wilaya_name_fr, w.name_ar AS wilaya_name_ar
       FROM orders o
       LEFT JOIN wilayas w ON w.code = o.wilaya_code
       ${whereSql}
       ORDER BY o.created_at DESC
       LIMIT ? OFFSET ?`,
    ).bind(...bindings, limit, offset),
  ])

  const total = Number(((countRes.results?.[0] ?? {}) as { total?: number }).total ?? 0)
  return c.json({
    orders: rowsRes.results ?? [],
    pagination: {
      page,
      limit,
      total,
      total_pages: Math.ceil(total / limit),
    },
  })
})

adminRoutes.get('/orders/export', async (c) => {
  const status = c.req.query('status')?.trim()
  const clauses: string[] = []
  const bindings: unknown[] = []
  if (status) {
    clauses.push('o.status = ?')
    bindings.push(status)
  }
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : ''

  const headers = [
    'Référence',
    'Date',
    'Statut',
    'Source',
    'Nom Complet',
    'Téléphone',
    'Wilaya',
    'Commune / Adresse',
    'Mode Livraison',
    'Produit',
    'Couleur',
    'Pointure',
    'Quantité',
    'Sous-total (DA)',
    'Livraison (DA)',
    'Total COD (DA)',
    'Note Cliente',
    'Notes Admin',
  ]

  const allRows: unknown[][] = []
  const pageSize = 500
  let offset = 0

  while (true) {
    const batch = await c.env.DB.prepare(
      `SELECT o.*, w.name_fr AS wilaya_name_fr
       FROM orders o
       LEFT JOIN wilayas w ON w.code = o.wilaya_code
       ${whereSql}
       ORDER BY o.created_at DESC
       LIMIT ? OFFSET ?`,
    )
      .bind(...bindings, pageSize, offset)
      .all<Record<string, unknown>>()

    const docs = batch.results ?? []
    for (const o of docs) {
      allRows.push([
        o.order_number,
        o.created_at,
        o.status,
        o.source,
        o.customer_name,
        o.customer_phone,
        `${o.wilaya_code} - ${o.wilaya_name_fr ?? ''}`.trim(),
        o.commune,
        o.delivery_type === 'stop_desk' ? 'Stop Desk' : 'À Domicile',
        o.product_snapshot_name,
        o.color_name,
        o.size_eu,
        o.quantity,
        o.subtotal_dzd,
        o.delivery_fee_dzd,
        o.total_dzd,
        o.customer_note ?? '',
        o.admin_notes ?? '',
      ])
    }

    if (docs.length < pageSize) break
    offset += pageSize
  }

  const csv =
    '\uFEFF' + [headers, ...allRows].map((row) => row.map(escapeCsvCell).join(',')).join('\n')

  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="alyria-commandes-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
})

adminRoutes.patch('/orders/:id', async (c) => {
  const id = c.req.param('id')
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON payload.' }, 400)
  }

  const parsed = updateOrderSchema.safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Invalid order update.', issues: parsed.error.flatten().fieldErrors }, 400)
  }

  const existing = await c.env.DB.prepare(
    'SELECT id, variant_id, quantity, status, stock_decremented, stock_restored FROM orders WHERE id = ? LIMIT 1',
  )
    .bind(id)
    .first<{
      id: string
      variant_id: string
      quantity: number
      status: string
      stock_decremented: number
      stock_restored: number
    }>()

  if (!existing) {
    return c.json({ error: 'Commande introuvable.' }, 404)
  }

  const nextStatus = parsed.data.status ?? existing.status
  const hasNotesUpdate = parsed.data.admin_notes !== undefined
  let restocked = false

  if (
    nextStatus === 'annulee' &&
    existing.stock_decremented === 1 &&
    existing.stock_restored === 0
  ) {
    // Atomic guarded transition prevents double-restock even under concurrent saves
    const guard = hasNotesUpdate
      ? await c.env.DB.prepare(
          "UPDATE orders SET status = 'annulee', stock_restored = 1, admin_notes = ? WHERE id = ? AND stock_decremented = 1 AND stock_restored = 0",
        )
          .bind(parsed.data.admin_notes, id)
          .run()
      : await c.env.DB.prepare(
          "UPDATE orders SET status = 'annulee', stock_restored = 1 WHERE id = ? AND stock_decremented = 1 AND stock_restored = 0",
        )
          .bind(id)
          .run()

    if ((guard.meta.changes ?? 0) === 1) {
      await c.env.DB.prepare(
        'UPDATE product_variants SET stock_quantity = stock_quantity + ? WHERE id = ?',
      )
        .bind(existing.quantity, existing.variant_id)
        .run()
      restocked = true
    }
  } else {
    const sets: string[] = []
    const vals: unknown[] = []
    if (parsed.data.status !== undefined) {
      sets.push('status = ?')
      vals.push(parsed.data.status)
    }
    if (hasNotesUpdate) {
      sets.push('admin_notes = ?')
      vals.push(parsed.data.admin_notes)
    }
    if (sets.length > 0) {
      vals.push(id)
      await c.env.DB.prepare(`UPDATE orders SET ${sets.join(', ')} WHERE id = ?`)
        .bind(...vals)
        .run()
    }
  }

  return c.json({ ok: true, status: nextStatus, restocked })
})

// ---------------------------------------------------------------------------
// 4. 58 Wilayas Delivery Fees Editor
// ---------------------------------------------------------------------------
adminRoutes.get('/wilayas', async (c) => {
  const res = await c.env.DB.prepare('SELECT * FROM wilayas ORDER BY code ASC').all()
  return c.json({ wilayas: res.results ?? [] })
})

adminRoutes.patch('/wilayas/:code', async (c) => {
  const code = c.req.param('code').padStart(2, '0')
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON payload.' }, 400)
  }

  const parsed = updateWilayaSchema.safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Invalid wilaya update.' }, 400)
  }

  const sets: string[] = []
  const vals: unknown[] = []
  if (parsed.data.stop_desk_price_dzd !== undefined) {
    sets.push('stop_desk_price_dzd = ?')
    vals.push(parsed.data.stop_desk_price_dzd)
  }
  if (parsed.data.home_delivery_price_dzd !== undefined) {
    sets.push('home_delivery_price_dzd = ?')
    vals.push(parsed.data.home_delivery_price_dzd)
  }
  if (parsed.data.is_active !== undefined) {
    sets.push('is_active = ?')
    vals.push(parsed.data.is_active ? 1 : 0)
  }

  if (sets.length === 0) return c.json({ error: 'No fields to update.' }, 400)
  vals.push(code)

  const res = await c.env.DB.prepare(`UPDATE wilayas SET ${sets.join(', ')} WHERE code = ?`)
    .bind(...vals)
    .run()
  if ((res.meta.changes ?? 0) === 0) {
    return c.json({ error: 'Wilaya introuvable.' }, 404)
  }

  return c.json({ ok: true })
})

// ---------------------------------------------------------------------------
// 5. Store Settings & Branding Media (Hero / Logo)
// ---------------------------------------------------------------------------
adminRoutes.get('/settings', async (c) => {
  const row = await c.env.DB.prepare('SELECT * FROM store_settings WHERE id = 1 LIMIT 1').first<
    Record<string, unknown>
  >()
  if (!row) return c.json({ settings: null })
  return c.json({
    settings: {
      ...row,
      hero_url: typeof row.hero_r2_key === 'string' && row.hero_r2_key ? `/api/media/${row.hero_r2_key}` : null,
      logo_url: typeof row.logo_r2_key === 'string' && row.logo_r2_key ? `/api/media/${row.logo_r2_key}` : null,
    },
  })
})

adminRoutes.patch('/settings', async (c) => {
  let body: unknown
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: 'Invalid JSON payload.' }, 400)
  }

  const parsed = updateSettingsSchema.safeParse(body)
  if (!parsed.success) {
    return c.json({ error: 'Invalid settings payload.', issues: parsed.error.flatten().fieldErrors }, 400)
  }

  const d = parsed.data
  const sets: string[] = []
  const vals: unknown[] = []
  const add = (col: string, val: unknown) => {
    sets.push(`${col} = ?`)
    vals.push(val)
  }

  if (d.announcement_fr !== undefined) add('announcement_fr', d.announcement_fr)
  if (d.announcement_ar !== undefined) add('announcement_ar', d.announcement_ar)
  if (d.announcement_en !== undefined) add('announcement_en', d.announcement_en)
  if (d.hero_eyebrow_fr !== undefined) add('hero_eyebrow_fr', d.hero_eyebrow_fr)
  if (d.hero_eyebrow_ar !== undefined) add('hero_eyebrow_ar', d.hero_eyebrow_ar)
  if (d.hero_eyebrow_en !== undefined) add('hero_eyebrow_en', d.hero_eyebrow_en)
  if (d.hero_title_fr !== undefined) add('hero_title_fr', d.hero_title_fr)
  if (d.hero_title_ar !== undefined) add('hero_title_ar', d.hero_title_ar)
  if (d.hero_title_en !== undefined) add('hero_title_en', d.hero_title_en)
  if (d.hero_subtitle_fr !== undefined) add('hero_subtitle_fr', d.hero_subtitle_fr)
  if (d.hero_subtitle_ar !== undefined) add('hero_subtitle_ar', d.hero_subtitle_ar)
  if (d.hero_subtitle_en !== undefined) add('hero_subtitle_en', d.hero_subtitle_en)
  if (d.hero_cta_fr !== undefined) add('hero_cta_fr', d.hero_cta_fr)
  if (d.hero_cta_ar !== undefined) add('hero_cta_ar', d.hero_cta_ar)
  if (d.hero_cta_en !== undefined) add('hero_cta_en', d.hero_cta_en)
  if (d.whatsapp_number !== undefined) add('whatsapp_number', d.whatsapp_number)
  if (d.instagram_url !== undefined) add('instagram_url', d.instagram_url)
  if (d.email !== undefined) add('email', d.email)
  if (d.meta_pixel_id !== undefined) {
    add('meta_pixel_id', d.meta_pixel_id === '' ? null : d.meta_pixel_id)
  }

  if (sets.length === 0) return c.json({ error: 'No fields to update.' }, 400)
  sets.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')")

  await c.env.DB.prepare(`UPDATE store_settings SET ${sets.join(', ')} WHERE id = 1`)
    .bind(...vals)
    .run()

  return c.json({ ok: true })
})

adminRoutes.post('/settings/media', async (c) => {
  const formData = await c.req.formData()
  const slot = formData.get('slot')
  if (slot !== 'hero' && slot !== 'logo') {
    return c.json({ error: 'Le champ "slot" doit être "hero" ou "logo".' }, 400)
  }

  const file = formData.get('file')
  if (!(file instanceof File)) {
    return c.json({ error: 'Fichier image requis (champ "file").' }, 400)
  }

  const ext = ALLOWED_IMAGE_MIME[file.type]
  if (!ext) {
    return c.json({ error: 'Format non supporté. Utilisez WebP, JPEG ou PNG.' }, 400)
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    return c.json({ error: 'Taille image invalide (max 5 Mo).' }, 400)
  }

  const col = slot === 'hero' ? 'hero_r2_key' : 'logo_r2_key'
  const previous = await c.env.DB.prepare(`SELECT ${col} AS prev_key FROM store_settings WHERE id = 1`)
    .first<{ prev_key: string | null }>()

  const r2Key = `branding/${crypto.randomUUID()}.${ext}`

  // Step 1: Upload to R2 first
  await c.env.MEDIA_BUCKET.put(r2Key, file.stream(), {
    httpMetadata: {
      contentType: file.type,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  })

  // Step 2: Update D1 — rollback R2 upload if D1 update fails
  try {
    await c.env.DB.prepare(
      `UPDATE store_settings SET ${col} = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = 1`,
    )
      .bind(r2Key)
      .run()
  } catch (err) {
    await c.env.MEDIA_BUCKET.delete(r2Key)
    console.error('D1 settings media update failed, rolled back R2 object:', err)
    return c.json({ error: 'Erreur lors de la mise à jour du média.' }, 500)
  }

  // Clean up previous branding object asynchronously
  if (previous?.prev_key && previous.prev_key !== r2Key) {
    c.executionCtx.waitUntil(c.env.MEDIA_BUCKET.delete(previous.prev_key))
  }

  return c.json({ ok: true, slot, r2_key: r2Key, url: `/api/media/${r2Key}` }, 201)
})
