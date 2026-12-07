import React from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { ProductDetailView } from '@/components/storefront/ProductDetailView'
import { StorefrontShell } from '@/components/storefront/StorefrontShell'
import {
  getCachedProductBySlug,
  getCachedStorefrontSettings,
  getCachedWilayas,
  getPublishedProductSlugs,
} from '@/lib/storefront-data'

export const revalidate = 3600

export async function generateStaticParams() {
  const slugs = await getPublishedProductSlugs()
  return slugs.map((slug) => ({ slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const product = await getCachedProductBySlug(slug)
  if (!product) {
    return { title: 'Modèle introuvable — ALYRIA' }
  }
  return {
    title: `${product.name} — ALYRIA`,
    description: product.description,
  }
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const [product, wilayas, settings] = await Promise.all([
    getCachedProductBySlug(slug),
    getCachedWilayas(),
    getCachedStorefrontSettings(),
  ])

  if (!product) {
    notFound()
  }

  return (
    <StorefrontShell settings={settings} wilayas={wilayas}>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-10 lg:py-14">
        <div className="mb-8">
          <Link
            href="/#collection"
            className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-taupe transition-colors hover:text-charcoal"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" strokeWidth={1.3} />
            <span>Collection ALYRIA</span>
          </Link>
        </div>

        <ProductDetailView
          product={product}
          wilayas={wilayas}
          whatsappNumber={settings.whatsappNumber}
        />
      </div>
    </StorefrontShell>
  )
}
