import { revalidatePath, revalidateTag } from 'next/cache'

export const CACHE_TAGS = {
  products: 'alyria-products',
  wilayas: 'alyria-wilayas',
  settings: 'alyria-storefront-settings',
  media: 'alyria-media',
  product: (slug: string) => `alyria-product-${slug}`,
} as const

function safeRevalidateTag(tag: string) {
  try {
    revalidateTag(tag, { expire: 0 })
  } catch {
    // Safe no-op outside Next.js HTTP request context (e.g. CLI seeds or build)
  }
}

function safeRevalidatePath(path: string, type?: 'layout' | 'page') {
  try {
    if (type) {
      revalidatePath(path, type)
    } else {
      revalidatePath(path)
    }
  } catch {
    // Safe no-op outside Next.js HTTP request context
  }
}

export function invalidateProductCaches(slug?: string | null, previousSlug?: string | null) {
  safeRevalidateTag(CACHE_TAGS.products)
  if (slug) {
    safeRevalidateTag(CACHE_TAGS.product(slug))
    safeRevalidatePath(`/produits/${slug}`)
  }
  if (previousSlug && previousSlug !== slug) {
    safeRevalidateTag(CACHE_TAGS.product(previousSlug))
    safeRevalidatePath(`/produits/${previousSlug}`)
  }
  safeRevalidatePath('/')
}

/**
 * Tag-only invalidation for stock changes triggered by storefront checkouts.
 * Checkout runs inside a Server Action called from `useTransition`, so this
 * deliberately avoids `revalidatePath`; the client calls `router.refresh()`
 * after a successful order. Tags also invalidate the ISR pages that read them.
 */
export function invalidateProductStockCaches(slugs: Array<string | null | undefined>) {
  safeRevalidateTag(CACHE_TAGS.products)
  for (const slug of new Set(slugs)) {
    if (slug) safeRevalidateTag(CACHE_TAGS.product(slug))
  }
}

export function invalidateWilayaCaches() {
  safeRevalidateTag(CACHE_TAGS.wilayas)
  safeRevalidatePath('/')
  safeRevalidatePath('/produits/[slug]', 'page')
}

export function invalidateStorefrontSettingsCaches() {
  safeRevalidateTag(CACHE_TAGS.settings)
  safeRevalidatePath('/')
  safeRevalidatePath('/suivi')
  safeRevalidatePath('/produits/[slug]', 'page')
}

export function invalidateMediaCaches() {
  safeRevalidateTag(CACHE_TAGS.media)
  safeRevalidateTag(CACHE_TAGS.products)
  safeRevalidateTag(CACHE_TAGS.settings)
  safeRevalidatePath('/')
  safeRevalidatePath('/produits/[slug]', 'page')
}
