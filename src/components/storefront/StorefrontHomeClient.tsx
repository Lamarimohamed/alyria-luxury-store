'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Banknote, ShieldCheck, Truck, X } from 'lucide-react'
import { formatDZD } from '@/lib/format'
import { BADGE_LABELS, CATEGORY_LABELS, UI_COPY } from '@/lib/i18n'
import type {
  StorefrontProduct,
  StorefrontSettingsData,
  StorefrontWilaya,
} from '@/lib/storefront-data'
import { ProductDetailView } from './ProductDetailView'
import { useStorefront } from './StorefrontProvider'

interface StorefrontHomeClientProps {
  products: StorefrontProduct[]
  wilayas: StorefrontWilaya[]
  settings: StorefrontSettingsData
}

type FilterCategory = 'all' | 'bottines' | 'bottes-hautes' | 'chelsea' | 'sabots-mules'

const FILTER_TABS: FilterCategory[] = [
  'all',
  'bottines',
  'bottes-hautes',
  'chelsea',
  'sabots-mules',
]

export function StorefrontHomeClient({
  products,
  wilayas,
  settings,
}: StorefrontHomeClientProps) {
  const { locale } = useStorefront()
  const copy = UI_COPY[locale]

  const [activeCategory, setActiveCategory] = useState<FilterCategory>('all')
  const [selectedProduct, setSelectedProduct] = useState<StorefrontProduct | null>(null)

  useEffect(() => {
    if (!selectedProduct) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedProduct(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [selectedProduct])

  const heroProduct = useMemo(
    () => products.find((p) => p.featuredInHero) ?? products[0] ?? null,
    [products],
  )

  const heroImage = settings.heroImage ?? heroProduct?.images[0] ?? null

  const heroEyebrow =
    locale === 'ar'
      ? settings.heroEyebrowAr
      : locale === 'en'
        ? settings.heroEyebrowEn
        : settings.heroEyebrowFr

  const heroHeadline =
    locale === 'ar'
      ? settings.heroHeadlineAr
      : locale === 'en'
        ? settings.heroHeadlineEn
        : settings.heroHeadlineFr

  const heroSubheadline =
    locale === 'ar'
      ? settings.heroSubheadlineAr
      : locale === 'en'
        ? settings.heroSubheadlineEn
        : settings.heroSubheadlineFr

  const heroCta =
    locale === 'ar'
      ? settings.heroCtaAr
      : locale === 'en'
        ? settings.heroCtaEn
        : settings.heroCtaFr

  const filteredProducts = useMemo(() => {
    if (activeCategory === 'all') return products
    return products.filter((p) => p.category === activeCategory)
  }, [products, activeCategory])

  const heroProductName = heroProduct
    ? locale === 'ar'
      ? heroProduct.nameAr
      : locale === 'en'
        ? heroProduct.nameEn
        : heroProduct.name
    : ''

  return (
    <>
      {/* 3. Editorial Split-Screen Hero Section */}
      <section className="border-b border-sand bg-ivory">
        <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-12">
          {/* Editorial Typography Panel */}
          <div className="order-2 flex flex-col justify-between px-5 py-12 sm:px-8 lg:order-1 lg:col-span-6 lg:border-e lg:border-sand lg:px-12 lg:py-20">
            <div className="my-auto max-w-lg">
              <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-gold">
                {heroEyebrow}
              </p>
              <h1 className="mt-4 font-serif text-4xl font-light leading-[1.08] tracking-wide text-charcoal sm:text-5xl lg:text-[58px]">
                {heroHeadline}
              </h1>
              <p className="mt-6 text-sm leading-relaxed text-taupe sm:text-[15px]">
                {heroSubheadline}
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-4">
                <a
                  href="#collection"
                  className="inline-flex items-center gap-3 border border-charcoal bg-charcoal px-8 py-4 text-[11px] font-medium uppercase tracking-[0.2em] text-white transition-colors hover:bg-charcoal/90"
                >
                  <span>{heroCta}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" strokeWidth={1.4} />
                </a>
              </div>
            </div>

            {heroProduct && (
              <div className="mt-12 flex items-center justify-between border-t border-sand pt-6 text-xs">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-taupe">
                    {copy.featuredLabel}
                  </p>
                  <p className="mt-1 font-serif text-base text-charcoal">{heroProductName}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProduct(heroProduct)}
                  className="border-b border-charcoal pb-0.5 text-[11px] uppercase tracking-[0.16em] text-charcoal transition-colors hover:border-gold hover:text-gold"
                >
                  {formatDZD(heroProduct.price, locale)}
                </button>
              </div>
            )}
          </div>

          {/* Editorial Hero Studio Photo */}
          <div className="order-1 lg:order-2 lg:col-span-6">
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-linen lg:h-full lg:min-h-[640px] lg:aspect-auto">
              {heroImage ? (
                <Image
                  src={heroImage.url}
                  alt={heroImage.alt || heroHeadline}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[420px] items-center justify-center text-xs uppercase tracking-[0.28em] text-taupe">
                  ALYRIA — WOMEN&apos;S WORLD
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Category Filter Bar & Product Catalog Grid */}
      <section id="collection" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-10 lg:py-20">
        <div id="nouveautes" className="mb-10 flex flex-col gap-6 border-b border-sand pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.26em] text-gold">
              {copy.catalogEyebrow}
            </p>
            <h2 className="mt-2 font-serif text-3xl font-light tracking-wide text-charcoal sm:text-4xl">
              {copy.catalogHeading}
            </h2>
          </div>

          {/* Text-only horizontal category tabs with hairline active underline */}
          <div className="flex items-center gap-6 overflow-x-auto pb-1" role="tablist">
            {FILTER_TABS.map((cat) => {
              const isActive = activeCategory === cat
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCategory(cat)}
                  className={`whitespace-nowrap border-b pb-2 text-xs uppercase tracking-[0.16em] transition-colors ${
                    isActive
                      ? 'border-charcoal font-medium text-charcoal'
                      : 'border-transparent text-taupe hover:text-charcoal'
                  }`}
                >
                  {CATEGORY_LABELS[locale][cat]}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mb-6 flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-taupe">
          <span>{CATEGORY_LABELS[locale][activeCategory]}</span>
          <span className="tabular-nums">{copy.catalogCount(filteredProducts.length)}</span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="border border-sand bg-linen/40 px-6 py-16 text-center text-sm text-taupe">
            {copy.emptyCatalog}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3.5 gap-y-10 sm:gap-x-6 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-14">
            {filteredProducts.map((product) => {
              const primaryImg = product.images[0]
              const secondaryImg = product.images[1]
              const badgeText = BADGE_LABELS[locale][product.badge]
              const localizedName =
                locale === 'ar'
                  ? product.nameAr
                  : locale === 'en'
                    ? product.nameEn
                    : product.name

              return (
                <article key={product.id} className="group flex flex-col">
                  {/* 3:4 Portrait Studio Frame with 2nd-Angle Hover Crossfade */}
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(product)}
                    className="relative block aspect-[3/4] w-full overflow-hidden border border-sand bg-linen text-start focus:outline-none focus-visible:ring-1 focus-visible:ring-gold"
                  >
                    {primaryImg ? (
                      <Image
                        src={primaryImg.url}
                        alt={primaryImg.alt || localizedName}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 33vw"
                        className={`object-cover transition-opacity duration-500 ${
                          secondaryImg ? 'group-hover:opacity-0' : ''
                        }`}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] uppercase tracking-[0.2em] text-taupe">
                        ALYRIA
                      </div>
                    )}

                    {secondaryImg && (
                      <Image
                        src={secondaryImg.url}
                        alt={secondaryImg.alt || `${localizedName} — angle 2`}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 33vw"
                        className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                      />
                    )}

                    {badgeText && (
                      <span
                        className={`absolute start-2.5 top-2.5 border bg-ivory/95 px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.16em] sm:start-3 sm:top-3 ${
                          product.badge === 'semelle-rouge' || product.badge === 'edition-limitee'
                            ? 'border-gold/70 text-charcoal'
                            : 'border-sand text-taupe'
                        }`}
                      >
                        {badgeText}
                      </span>
                    )}

                    <span className="pointer-events-none absolute inset-x-0 bottom-0 hidden translate-y-full border-t border-sand bg-ivory/95 py-2.5 text-center text-[10px] font-medium uppercase tracking-[0.18em] text-charcoal transition-transform duration-300 group-hover:translate-y-0 sm:block">
                      {copy.quickOrder}
                    </span>
                  </button>

                  {/* Color Swatch Dots */}
                  <div className="mt-3 flex items-center gap-1.5">
                    {product.colors.map((color) => (
                      <span
                        key={color.id || color.name}
                        title={
                          locale === 'ar'
                            ? color.nameAr
                            : locale === 'en'
                              ? color.nameEn
                              : color.name
                        }
                        className="h-2.5 w-2.5 border border-charcoal/20"
                        style={{ backgroundColor: color.hex }}
                      />
                    ))}
                  </div>

                  {/* Name & Price */}
                  <div className="mt-2 flex flex-col gap-1">
                    <Link
                      href={`/produits/${product.slug}`}
                      className="font-serif text-base font-normal leading-snug text-charcoal transition-colors hover:text-gold sm:text-lg"
                    >
                      {localizedName}
                    </Link>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-medium tracking-wide text-charcoal tabular-nums sm:text-sm">
                        {formatDZD(product.price, locale)}
                      </span>
                      {product.oldPrice && product.oldPrice > product.price && (
                        <span className="text-[11px] text-taupe line-through tabular-nums">
                          {formatDZD(product.oldPrice, locale)}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* 6. Minimal 3-Column Trust Strip */}
      <section className="border-t border-sand bg-linen/45">
        <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-sand md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="flex flex-col items-start gap-3 px-6 py-10 lg:px-10">
            <Truck className="h-5 w-5 text-gold" strokeWidth={1.2} />
            <h3 className="font-serif text-xl font-normal tracking-wide text-charcoal">
              {copy.trust1Title}
            </h3>
            <p className="text-xs leading-relaxed text-taupe">{copy.trust1Desc}</p>
          </div>

          <div className="flex flex-col items-start gap-3 px-6 py-10 lg:px-10">
            <Banknote className="h-5 w-5 text-gold" strokeWidth={1.2} />
            <h3 className="font-serif text-xl font-normal tracking-wide text-charcoal">
              {copy.trust2Title}
            </h3>
            <p className="text-xs leading-relaxed text-taupe">{copy.trust2Desc}</p>
          </div>

          <div className="flex flex-col items-start gap-3 px-6 py-10 lg:px-10">
            <ShieldCheck className="h-5 w-5 text-gold" strokeWidth={1.2} />
            <h3 className="font-serif text-xl font-normal tracking-wide text-charcoal">
              {copy.trust3Title}
            </h3>
            <p className="text-xs leading-relaxed text-taupe">{copy.trust3Desc}</p>
          </div>
        </div>
      </section>

      {/* 5. Product Detail Modal + Direct 1-Step Algerian COD Checkout */}
      {selectedProduct && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-0 sm:p-6"
        >
          <div className="relative h-full w-full max-w-5xl overflow-y-auto border border-sand bg-ivory sm:max-h-[92vh]">
            <div className="sticky top-0 z-20 flex items-center justify-between border-b border-sand bg-ivory/95 px-5 py-3.5 backdrop-blur-xs sm:px-8">
              <span className="text-[10px] font-medium uppercase tracking-[0.24em] text-taupe">
                ALYRIA — {CATEGORY_LABELS[locale][selectedProduct.category]}
              </span>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                aria-label="Fermer"
                className="flex h-8 w-8 items-center justify-center border border-sand bg-ivory text-charcoal transition-colors hover:border-charcoal"
              >
                <X className="h-4 w-4" strokeWidth={1.3} />
              </button>
            </div>

            <div className="p-5 sm:p-8">
              <ProductDetailView
                product={selectedProduct}
                wilayas={wilayas}
                whatsappNumber={settings.whatsappNumber}
                isModal
                onCloseModal={() => setSelectedProduct(null)}
              />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
