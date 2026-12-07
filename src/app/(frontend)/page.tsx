import React from 'react'
import { StorefrontHomeClient } from '@/components/storefront/StorefrontHomeClient'
import { StorefrontShell } from '@/components/storefront/StorefrontShell'
import {
  getCachedProducts,
  getCachedStorefrontSettings,
  getCachedWilayas,
} from '@/lib/storefront-data'

export const revalidate = 3600

export default async function HomePage() {
  const [products, wilayas, settings] = await Promise.all([
    getCachedProducts(),
    getCachedWilayas(),
    getCachedStorefrontSettings(),
  ])

  return (
    <StorefrontShell settings={settings} wilayas={wilayas}>
      <StorefrontHomeClient products={products} wilayas={wilayas} settings={settings} />
    </StorefrontShell>
  )
}
