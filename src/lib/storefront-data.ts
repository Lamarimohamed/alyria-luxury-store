import { unstable_cache } from 'next/cache'
import { sizeAvailability } from './order-rules'
import { findBySlug, getPayloadClient } from './payload'
import { CACHE_TAGS } from './revalidation'

export interface MediaAsset {
  id: string
  url: string
  alt: string
  width: number
  height: number
}

export interface ProductColor {
  id: string
  name: string
  nameAr: string
  nameEn: string
  hex: string
}

export interface ProductSize {
  id: string
  size: '36' | '37' | '38' | '39' | '40' | '41'
  inStock: boolean
  quantity: number
}

export interface StorefrontProduct {
  id: string
  name: string
  nameAr: string
  nameEn: string
  slug: string
  category: 'bottines' | 'bottes-hautes' | 'chelsea' | 'sabots-mules'
  price: number
  oldPrice: number | null
  material: 'cuir' | 'daim' | 'cuir-daim'
  heelHeight: string | null
  badge: 'none' | 'nouveau' | 'semelle-rouge' | 'edition-limitee'
  stock: number
  featuredInHero: boolean
  description: string
  descriptionAr: string
  descriptionEn: string
  images: MediaAsset[]
  colors: ProductColor[]
  sizes: ProductSize[]
}

export interface StorefrontWilaya {
  id: string
  code: string
  name: string
  nameAr: string
  displayLabel: string
  stopDeskFee: number
  homeDeliveryFee: number
}

export interface StorefrontSettingsData {
  announcementFr: string
  announcementAr: string
  announcementEn: string
  brandLogo: MediaAsset | null
  heroImage: MediaAsset | null
  heroEyebrowFr: string
  heroEyebrowAr: string
  heroEyebrowEn: string
  heroHeadlineFr: string
  heroHeadlineAr: string
  heroHeadlineEn: string
  heroSubheadlineFr: string
  heroSubheadlineAr: string
  heroSubheadlineEn: string
  heroCtaFr: string
  heroCtaAr: string
  heroCtaEn: string
  whatsappNumber: string
  instagramUrl: string
  contactEmail: string
  metaPixelId: string | null
}

function extractMediaAsset(value: unknown, fallbackAlt: string): MediaAsset | null {
  if (!value || typeof value !== 'object') return null
  const media = value as Record<string, unknown>
  if (typeof media.url !== 'string' || !media.url) return null
  return {
    id: String(media.id ?? ''),
    url: media.url,
    alt: typeof media.alt === 'string' && media.alt.trim() ? media.alt : fallbackAlt,
    width: typeof media.width === 'number' && media.width > 0 ? media.width : 960,
    height: typeof media.height === 'number' && media.height > 0 ? media.height : 1280,
  }
}

function mapProductDoc(raw: unknown): StorefrontProduct {
  const doc = raw as Record<string, unknown>
  const name = String(doc.name ?? '')
  const rawImages = Array.isArray(doc.images) ? doc.images : []
  const images: MediaAsset[] = []
  for (const row of rawImages) {
    if (row && typeof row === 'object') {
      const entry = row as Record<string, unknown>
      const asset = extractMediaAsset(
        entry.image,
        typeof entry.alt === 'string' && entry.alt.trim() ? entry.alt : name,
      )
      if (asset) {
        if (typeof entry.alt === 'string' && entry.alt.trim()) {
          asset.alt = entry.alt.trim()
        }
        images.push(asset)
      }
    }
  }

  const rawColors = Array.isArray(doc.colors) ? doc.colors : []
  const colors: ProductColor[] = rawColors
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    .map((c, idx) => ({
      id: String(c.id ?? idx),
      name: String(c.name ?? 'Noir'),
      nameAr: String(c.nameAr || c.name || 'أسود'),
      nameEn: String(c.nameEn || c.name || 'Black'),
      hex: typeof c.hex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c.hex) ? c.hex : '#141414',
    }))

  const rawSizes = Array.isArray(doc.sizes) ? doc.sizes : []
  const sizes: ProductSize[] = rawSizes
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s, idx) => {
      const availability = sizeAvailability({
        inStock: typeof s.inStock === 'boolean' ? s.inStock : null,
        quantity: typeof s.quantity === 'number' ? s.quantity : null,
      })
      return {
        id: String(s.id ?? idx),
        size: String(s.size ?? '38') as ProductSize['size'],
        inStock: availability.available,
        quantity: availability.quantity ?? 0,
      }
    })

  return {
    id: String(doc.id ?? ''),
    name,
    nameAr: String(doc.nameAr || name),
    nameEn: String(doc.nameEn || name),
    slug: String(doc.slug ?? ''),
    category: (String(doc.category ?? 'bottines') as StorefrontProduct['category']),
    price: Number(doc.price ?? 0),
    oldPrice: typeof doc.oldPrice === 'number' && doc.oldPrice > 0 ? doc.oldPrice : null,
    material: (String(doc.material ?? 'cuir') as StorefrontProduct['material']),
    heelHeight: typeof doc.heelHeight === 'string' && doc.heelHeight.trim() ? doc.heelHeight : null,
    badge: (String(doc.badge ?? 'none') as StorefrontProduct['badge']),
    stock: Number(doc.stock ?? 0),
    featuredInHero: Boolean(doc.featuredInHero),
    description: String(doc.description ?? ''),
    descriptionAr: String(doc.descriptionAr || doc.description || ''),
    descriptionEn: String(doc.descriptionEn || doc.description || ''),
    images,
    colors,
    sizes,
  }
}

export const getCachedProducts = unstable_cache(
  async (): Promise<StorefrontProduct[]> => {
    const payload = await getPayloadClient()
    const { docs } = await payload.find({
      collection: 'products',
      overrideAccess: false,
      depth: 2,
      limit: 100,
      sort: '_order',
    })
    return docs.map(mapProductDoc)
  },
  ['alyria-products-list'],
  {
    tags: [CACHE_TAGS.products, CACHE_TAGS.media],
    revalidate: 3600,
  },
)

export async function getCachedProductBySlug(slug: string): Promise<StorefrontProduct | null> {
  const loader = unstable_cache(
    async (targetSlug: string): Promise<StorefrontProduct | null> => {
      const doc = await findBySlug('products', targetSlug, { depth: 2, draft: false })
      if (!doc) return null
      return mapProductDoc(doc)
    },
    ['alyria-product-by-slug', slug],
    {
      tags: [CACHE_TAGS.products, CACHE_TAGS.product(slug), CACHE_TAGS.media],
      revalidate: 3600,
    },
  )
  return loader(slug)
}

export async function getPublishedProductSlugs(): Promise<string[]> {
  const products = await getCachedProducts()
  return products.map((p) => p.slug).filter(Boolean)
}

export const getCachedWilayas = unstable_cache(
  async (): Promise<StorefrontWilaya[]> => {
    const payload = await getPayloadClient()
    const { docs } = await payload.find({
      collection: 'wilayas',
      overrideAccess: false,
      where: {
        active: { not_equals: false },
      },
      sort: 'code',
      limit: 100,
      depth: 0,
    })
    return docs.map((doc) => ({
      id: String(doc.id),
      code: String(doc.code).padStart(2, '0'),
      name: String(doc.name),
      nameAr: String(doc.nameAr ?? doc.name),
      displayLabel: String(doc.displayLabel ?? `${String(doc.code).padStart(2, '0')} - ${doc.name}`),
      stopDeskFee: Number(doc.stopDeskFee ?? 450),
      homeDeliveryFee: Number(doc.homeDeliveryFee ?? 700),
    }))
  },
  ['alyria-wilayas-list'],
  {
    tags: [CACHE_TAGS.wilayas],
    revalidate: 3600,
  },
)

export const getCachedStorefrontSettings = unstable_cache(
  async (): Promise<StorefrontSettingsData> => {
    const payload = await getPayloadClient()
    const doc = (await payload.findGlobal({
      slug: 'storefront-settings',
      overrideAccess: false,
      depth: 2,
    })) as unknown as Record<string, unknown>

    return {
      announcementFr: String(
        doc.announcementFr || 'Livraison disponible 58 Wilayas • Paiement à la livraison',
      ),
      announcementAr: String(
        doc.announcementAr || 'التوصيل متوفر لـ 58 ولاية • الدفع عند الاستلام',
      ),
      announcementEn: String(
        doc.announcementEn || 'Delivery available across all 58 Wilayas • Cash on Delivery',
      ),
      brandLogo: extractMediaAsset(doc.brandLogo, 'ALYRIA'),
      heroImage: extractMediaAsset(doc.heroImage, 'ALYRIA Editorial Footwear'),
      heroEyebrowFr: String(doc.heroEyebrowFr || 'COLLECTION AUTOMNE — HIVER'),
      heroEyebrowAr: String(doc.heroEyebrowAr || 'تشكيلة الخريف والشتاء'),
      heroEyebrowEn: String(doc.heroEyebrowEn || 'AUTUMN — WINTER EDIT'),
      heroHeadlineFr: String(doc.heroHeadlineFr || "L'Élégance à Chaque Pas"),
      heroHeadlineAr: String(doc.heroHeadlineAr || 'الأناقة في كل خطوة'),
      heroHeadlineEn: String(doc.heroHeadlineEn || 'Quiet Elegance in Every Step'),
      heroSubheadlineFr: String(
        doc.heroSubheadlineFr ||
          'Des bottines en cuir lisse, daim velouté et détails or brossé — livrées dans les 58 wilayas.',
      ),
      heroSubheadlineAr: String(
        doc.heroSubheadlineAr ||
          'أحذية نسائية راقية من الجلد والشمواه الفاخر بتفاصيل ذهبية ناعمة — توصيل إلى 58 ولاية.',
      ),
      heroSubheadlineEn: String(
        doc.heroSubheadlineEn ||
          'Sculpted calfskin boots, velvety suede mules, and brushed champagne-gold hardware — delivered across all 58 Wilayas.',
      ),
      heroCtaFr: String(doc.heroCtaFr || 'Découvrir la Collection'),
      heroCtaAr: String(doc.heroCtaAr || 'اكتشفي التشكيلة'),
      heroCtaEn: String(doc.heroCtaEn || 'Explore the Collection'),
      whatsappNumber: String(doc.whatsappNumber || '213550123456'),
      instagramUrl: String(doc.instagramUrl || 'https://www.instagram.com/alyria.world/'),
      contactEmail: String(doc.contactEmail || 'contact@alyria.world'),
      metaPixelId:
        typeof doc.metaPixelId === 'string' && /^\d{5,20}$/.test(doc.metaPixelId.trim())
          ? doc.metaPixelId.trim()
          : null,
    }
  },
  ['alyria-storefront-settings'],
  {
    tags: [CACHE_TAGS.settings, CACHE_TAGS.media],
    revalidate: 3600,
  },
)
