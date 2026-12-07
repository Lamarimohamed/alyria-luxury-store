import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { storeApi } from '@/lib/api'
import type { StoreProduct } from '@/lib/types'
import { ProductDetailView } from '@/components/storefront/ProductDetailView'
import { useStorefront } from '@/components/storefront/StorefrontProvider'

export function ProductPage() {
  const { slug } = useParams<{ slug: string }>()
  const { products, wilayas, settings } = useStorefront()

  const cached = products.find((p) => p.slug === slug) ?? null
  const [product, setProduct] = useState<StoreProduct | null>(cached)
  const [loading, setLoading] = useState(!cached)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    if (!slug) return
    let active = true
    setNotFound(false)

    storeApi
      .getProduct(slug)
      .then((res) => {
        if (!active) return
        setProduct(res.product)
        document.title = `${res.product.name_fr} — ALYRIA`
      })
      .catch(() => {
        if (!active) return
        setNotFound(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [slug])

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-10 lg:py-14">
      <div className="mb-8">
        <Link
          to="/#collection"
          className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-taupe transition-colors hover:text-charcoal"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" strokeWidth={1.3} />
          <span>Collection ALYRIA</span>
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="aspect-[3/4] animate-pulse border border-sand bg-linen lg:col-span-6" />
          <div className="space-y-4 lg:col-span-6">
            <div className="h-8 w-2/3 animate-pulse bg-linen" />
            <div className="h-5 w-1/3 animate-pulse bg-linen" />
            <div className="h-40 w-full animate-pulse bg-linen" />
          </div>
        </div>
      ) : notFound || !product ? (
        <div className="border border-sand bg-linen/50 px-6 py-20 text-center">
          <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-gold">404</p>
          <h1 className="mt-2 font-serif text-3xl font-light text-charcoal">
            Modèle introuvable
          </h1>
          <Link
            to="/"
            className="mt-6 inline-block border border-charcoal bg-charcoal px-6 py-3 text-[11px] font-medium uppercase tracking-[0.18em] text-ivory"
          >
            Retour à la collection
          </Link>
        </div>
      ) : (
        <ProductDetailView
          product={product}
          wilayas={wilayas}
          whatsappNumber={settings.whatsapp_number}
        />
      )}
    </div>
  )
}
