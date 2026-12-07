import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Banknote, ShieldCheck, Truck, X } from 'lucide-react'
import { formatDZD } from '@/lib/format'
import { BADGE_LABELS, CATEGORY_LABELS, UI_COPY } from '@/lib/i18n'
import type { ProductCategory, StoreProduct } from '@/lib/types'
import { ProductDetailView } from './ProductDetailView'
import { useStorefront } from './StorefrontProvider'

type FilterCategory = 'all' | ProductCategory

const FILTER_TABS: FilterCategory[] = [
  'all',
  'bottines',
  'bottes-hautes',
  'chelsea',
  'sabots-mules',
]

export function StorefrontHomeClient() {
  const { locale, products, wilayas, settings, loading } = useStorefront()
  const copy = UI_COPY[locale]

  const [activeCategory, setActiveCategory] = useState<FilterCategory>('all')
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null)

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
    () => products.find((p) => p.is_featured_hero) ?? products[0] ?? null,
    [products],
  )

  const heroImageUrl = settings.hero_url ?? heroProduct?.images[0]?.url ?? null

  const heroEyebrow =
    locale === 'ar'
      ? settings.hero_eyebrow_ar || settings.hero_eyebrow_fr
      : locale === 'en'
        ? settings.hero_eyebrow_en || settings.hero_eyebrow_fr
        : settings.hero_eyebrow_fr

  const heroHeadline =
    locale === 'ar'
      ? settings.hero_title_ar || settings.hero_title_fr
      : locale === 'en'
        ? settings.hero_title_en || settings.hero_title_fr
        : settings.hero_title_fr

  const heroSubheadline =
    locale === 'ar'
      ? settings.hero_subtitle_ar || settings.hero_subtitle_fr
      : locale === 'en'
        ? settings.hero_subtitle_en || settings.hero_subtitle_fr
        : settings.hero_subtitle_fr

  const heroCta =
    locale === 'ar'
      ? settings.hero_cta_ar || settings.hero_cta_fr
      : locale === 'en'
        ? settings.hero_cta_en || settings.hero_cta_fr
        : settings.hero_cta_fr

  const filteredProducts = useMemo(() => {
    if (activeCategory === 'all') return products
    return products.filter((p) => p.category === activeCategory)
  }, [products, activeCategory])

  const heroProductName = heroProduct
    ? locale === 'ar'
      ? heroProduct.name_ar || heroProduct.name_fr
      : locale === 'en'
        ? heroProduct.name_en || heroProduct.name_fr
        : heroProduct.name_fr
    : ''

  return (
    <>
      {/* Editorial Split-Screen Hero */}
      <section className="border-b border-sand bg-ivory">
        <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-12">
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

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <a
                  href="#collection"
                  className="inline-flex items-center gap-2.5 border border-charcoal bg-charcoal px-7 py-3.5 text-[11px] font-medium uppercase tracking-[0.2em] text-ivory transition-colors hover:bg-charcoal/90"
                >
                  <span>{heroCta}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" strokeWidth={1.4} />
                </a>

                {heroProduct && (
                  <Link
                    to={`/produits/${heroProduct.slug}`}
                    className="inline-flex items-center border border-sand bg-ivory px-6 py-3.5 text-[11px] font-medium uppercase tracking-[0.18em] text-charcoal transition-colors hover:border-charcoal"
                  >
                    {copy.featuredLabel}
                  </Link>
                )}
              </div>
            </div>

            {heroProduct && (
              <div className="mt-12 border-t border-sand pt-5">
                <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-taupe">
                  {copy.featuredLabel}
                </p>
                <div className="mt-1.5 flex items-baseline justify-between gap-4">
                  <Link
                    to={`/produits/${heroProduct.slug}`}
                    className="font-serif text-lg text-charcoal transition-colors hover:text-gold"
                  >
                    {heroProductName}
                  </Link>
                  <span className="text-xs font-medium text-charcoal tabular-nums">
                    {formatDZD(heroProduct.price_dzd, locale)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="order-1 lg:order-2 lg:col-span-6">
            <div className="relative aspect-[3/4] w-full overflow-hidden bg-linen lg:h-full lg:min-h-[620px] lg:aspect-auto">
              {heroImageUrl ? (
                <img
                  src={heroImageUrl}
                  alt={heroHeadline}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[380px] w-full flex-col items-center justify-center bg-linen px-8 text-center">
                  <p className="font-serif text-5xl font-light tracking-[0.3em] text-charcoal/25">
                    ALYRIA
                  </p>
                  <p className="mt-3 text-[10px] uppercase tracking-[0.28em] text-taupe">
                    WOMEN&apos;S WORLD • ALGÉRIE
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Luxury Trust Strip */}
      <section className="border-b border-sand bg-linen/50">
        <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-sand px-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-6 lg:px-10">
          <div className="flex items-center gap-3.5 py-5 sm:justify-center sm:px-4">
            <Truck className="h-4 w-4 shrink-0 text-gold" strokeWidth={1.3} />
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-charcoal">
              {copy.trust1Title}
            </span>
          </div>
          <div className="flex items-center gap-3.5 py-5 sm:justify-center sm:px-4">
            <Banknote className="h-4 w-4 shrink-0 text-gold" strokeWidth={1.3} />
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-charcoal">
              {copy.trust2Title}
            </span>
          </div>
          <div className="flex items-center gap-3.5 py-5 sm:justify-center sm:px-4">
            <ShieldCheck className="h-4 w-4 shrink-0 text-gold" strokeWidth={1.3} />
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-charcoal">
              {copy.trust3Title}
            </span>
          </div>
        </div>
      </section>

      {/* Collection & Category Filter */}
      <section id="collection" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        <div className="flex flex-col gap-6 border-b border-sand pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.26em] text-gold">
              {copy.catalogEyebrow}
            </p>
            <h2 className="mt-2 font-serif text-3xl font-light tracking-wide text-charcoal sm:text-4xl">
              {copy.catalogHeading}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {FILTER_TABS.map((cat) => {
              const active = activeCategory === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`border px-4 py-2 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors ${
                    active
                      ? 'border-charcoal bg-charcoal text-ivory'
                      : 'border-sand bg-ivory text-taupe hover:border-charcoal hover:text-charcoal'
                  }`}
                >
                  {CATEGORY_LABELS[locale][cat]}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-taupe">
          <span>{copy.catalogCount(filteredProducts.length)}</span>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3 lg:gap-x-8">
            {[1, 2, 3].map((n) => (
              <div key={n} className="animate-pulse">
                <div className="aspect-[3/4] w-full border border-sand bg-linen" />
                <div className="mt-4 h-4 w-2/3 bg-linen" />
                <div className="mt-2 h-3 w-1/3 bg-linen" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-10 border border-sand bg-linen/50 px-6 py-16 text-center">
            <p className="font-serif text-xl text-charcoal">{copy.emptyCatalog}</p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3 lg:gap-x-8">
            {filteredProducts.map((product) => {
              const name =
                locale === 'ar'
                  ? product.name_ar || product.name_fr
                  : locale === 'en'
                    ? product.name_en || product.name_fr
                    : product.name_fr
              const cover = product.images[0]
              const badgeLabel = BADGE_LABELS[locale][product.badge]
              const uniqueColors = Array.from(
                new Map(product.variants.map((v) => [v.color_name_fr, v.color_hex])).entries(),
              )

              return (
                <article key={product.id} className="group flex flex-col">
                  <div className="relative aspect-[3/4] w-full overflow-hidden border border-sand bg-linen">
                    <Link to={`/produits/${product.slug}`} className="block h-full w-full">
                      {cover ? (
                        <img
                          src={cover.url}
                          alt={name}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-serif text-2xl tracking-[0.26em] text-charcoal/25">
                          ALYRIA
                        </div>
                      )}
                    </Link>

                    {badgeLabel && (
                      <span className="pointer-events-none absolute start-3 top-3 border border-sand bg-ivory/95 px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.18em] text-charcoal">
                        {badgeLabel}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedProduct(product)}
                      className="absolute inset-x-3 bottom-3 border border-charcoal bg-charcoal/95 py-2.5 text-[10px] font-medium uppercase tracking-[0.18em] text-ivory opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      {copy.quickOrder}
                    </button>
                  </div>

                  <div className="mt-3.5 flex flex-1 flex-col justify-between">
                    <div>
                      <Link
                        to={`/produits/${product.slug}`}
                        className="font-serif text-lg leading-snug text-charcoal transition-colors hover:text-gold sm:text-xl"
                      >
                        {name}
                      </Link>
                      <div className="mt-1 flex items-baseline gap-2.5">
                        <span className="text-xs font-medium text-charcoal tabular-nums sm:text-sm">
                          {formatDZD(product.price_dzd, locale)}
                        </span>
                        {product.compare_at_price_dzd &&
                          product.compare_at_price_dzd > product.price_dzd && (
                            <span className="text-[11px] text-taupe line-through tabular-nums">
                              {formatDZD(product.compare_at_price_dzd, locale)}
                            </span>
                          )}
                      </div>
                    </div>

                    {uniqueColors.length > 0 && (
                      <div className="mt-2.5 flex items-center gap-1.5">
                        {uniqueColors.map(([colorName, hex]) => (
                          <span
                            key={colorName}
                            title={colorName}
                            className="h-3 w-3 border border-charcoal/20"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* Quick-Order Product Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/55 p-3 sm:p-6">
          <div className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto border border-sand bg-ivory p-5 sm:p-8">
            <button
              type="button"
              onClick={() => setSelectedProduct(null)}
              aria-label="Fermer"
              className="absolute end-4 top-4 z-10 flex h-9 w-9 items-center justify-center border border-sand bg-ivory text-charcoal transition-colors hover:border-charcoal"
            >
              <X className="h-4 w-4" strokeWidth={1.3} />
            </button>

            <ProductDetailView
              product={selectedProduct}
              wilayas={wilayas}
              whatsappNumber={settings.whatsapp_number}
              isModal
              onCloseModal={() => setSelectedProduct(null)}
            />
          </div>
        </div>
      )}
    </>
  )
}
