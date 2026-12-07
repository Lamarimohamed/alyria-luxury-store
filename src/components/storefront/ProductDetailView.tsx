import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'
import { formatDZD } from '@/lib/format'
import { BADGE_LABELS, MATERIAL_LABELS, UI_COPY } from '@/lib/i18n'
import { trackMetaViewContent } from '@/lib/meta-pixel'
import { EU_SIZES, type StoreProduct, type StoreWilaya } from '@/lib/types'
import { CodOrderForm } from './CodOrderForm'
import { useStorefront } from './StorefrontProvider'

interface ProductDetailViewProps {
  product: StoreProduct
  wilayas: StoreWilaya[]
  whatsappNumber: string
  isModal?: boolean
  onCloseModal?: () => void
}

interface ColorGroup {
  nameFr: string
  nameAr: string
  nameEn: string
  hex: string
}

export function ProductDetailView({
  product,
  wilayas,
  whatsappNumber,
  isModal = false,
  onCloseModal,
}: ProductDetailViewProps) {
  const { locale } = useStorefront()
  const copy = UI_COPY[locale]

  const colors = useMemo<ColorGroup[]>(() => {
    const map = new Map<string, ColorGroup>()
    for (const v of product.variants) {
      if (!map.has(v.color_name_fr)) {
        map.set(v.color_name_fr, {
          nameFr: v.color_name_fr,
          nameAr: v.color_name_ar || v.color_name_fr,
          nameEn: v.color_name_en || v.color_name_fr,
          hex: v.color_hex || '#141414',
        })
      }
    }
    return Array.from(map.values())
  }, [product.variants])

  const [activeImageIdx, setActiveImageIdx] = useState(0)
  const [selectedColorFr, setSelectedColorFr] = useState<string>(colors[0]?.nameFr ?? '')
  const [quantity, setQuantity] = useState(1)
  const touchStartX = useRef<number | null>(null)

  useEffect(() => {
    if (colors.length > 0 && !colors.some((c) => c.nameFr === selectedColorFr)) {
      setSelectedColorFr(colors[0].nameFr)
    }
  }, [colors, selectedColorFr])

  const variantsForColor = useMemo(
    () => product.variants.filter((v) => v.color_name_fr === selectedColorFr),
    [product.variants, selectedColorFr],
  )

  const firstAvailableSize = useMemo(
    () => variantsForColor.find((v) => v.stock_quantity > 0)?.size_eu ?? null,
    [variantsForColor],
  )

  const [selectedSize, setSelectedSize] = useState<number | null>(firstAvailableSize)

  useEffect(() => {
    const stillAvailable = variantsForColor.some(
      (v) => v.size_eu === selectedSize && v.stock_quantity > 0,
    )
    if (!stillAvailable) {
      setSelectedSize(firstAvailableSize)
    }
  }, [variantsForColor, selectedSize, firstAvailableSize])

  const activeVariant = useMemo(
    () =>
      variantsForColor.find((v) => v.size_eu === selectedSize && v.stock_quantity > 0) ?? null,
    [variantsForColor, selectedSize],
  )

  useEffect(() => {
    if (activeVariant && quantity > activeVariant.stock_quantity) {
      setQuantity(Math.max(1, activeVariant.stock_quantity))
    }
  }, [activeVariant, quantity])

  useEffect(() => {
    trackMetaViewContent({
      id: product.id,
      name: product.name_fr,
      category: product.category,
      price: product.price_dzd,
    })
  }, [product.id, product.name_fr, product.category, product.price_dzd])

  const localizedName =
    locale === 'ar'
      ? product.name_ar || product.name_fr
      : locale === 'en'
        ? product.name_en || product.name_fr
        : product.name_fr

  const localizedDesc =
    locale === 'ar'
      ? product.description_ar || product.description_fr
      : locale === 'en'
        ? product.description_en || product.description_fr
        : product.description_fr

  const activeColor = colors.find((c) => c.nameFr === selectedColorFr) ?? colors[0]
  const localizedColorName = activeColor
    ? locale === 'ar'
      ? activeColor.nameAr
      : locale === 'en'
        ? activeColor.nameEn
        : activeColor.nameFr
    : ''

  const images = product.images
  const activeImage = images[activeImageIdx] ?? images[0]
  const badgeLabel = BADGE_LABELS[locale][product.badge]
  const materialLabel = MATERIAL_LABELS[locale][product.material]

  const handlePrevImage = () => {
    if (images.length <= 1) return
    setActiveImageIdx((idx) => (idx === 0 ? images.length - 1 : idx - 1))
  }

  const handleNextImage = () => {
    if (images.length <= 1) return
    setActiveImageIdx((idx) => (idx === images.length - 1 ? 0 : idx + 1))
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || images.length <= 1) return
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
    const delta = endX - touchStartX.current
    if (Math.abs(delta) > 40) {
      if (delta < 0) handleNextImage()
      else handlePrevImage()
    }
    touchStartX.current = null
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
      {/* Gallery column (strict 3:4 photography) */}
      <div className="lg:col-span-6">
        <div className="lg:sticky lg:top-24">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative aspect-[3/4] w-full overflow-hidden border border-sand bg-linen"
          >
            {activeImage ? (
              <img
                src={activeImage.url}
                alt={localizedName}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs uppercase tracking-[0.22em] text-taupe">
                <span className="font-serif text-3xl font-light tracking-[0.28em] text-charcoal/30">
                  ALYRIA
                </span>
                <span className="text-[10px]">Photo studio bientôt disponible</span>
              </div>
            )}

            {badgeLabel && (
              <span className="absolute start-4 top-4 border border-sand bg-ivory/95 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-charcoal">
                {badgeLabel}
              </span>
            )}

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevImage}
                  aria-label="Image précédente"
                  className="absolute start-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center border border-sand bg-ivory/90 text-charcoal transition-colors hover:border-charcoal hover:bg-ivory"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.3} />
                </button>
                <button
                  type="button"
                  onClick={handleNextImage}
                  aria-label="Image suivante"
                  className="absolute end-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center border border-sand bg-ivory/90 text-charcoal transition-colors hover:border-charcoal hover:bg-ivory"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.3} />
                </button>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-5">
              {images.map((img, idx) => (
                <button
                  key={img.id || idx}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`relative aspect-[3/4] overflow-hidden border bg-linen transition-colors ${
                    idx === activeImageIdx
                      ? 'border-charcoal'
                      : 'border-sand opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={`${localizedName} ${idx + 1}`}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Details & 1-Step COD Form column */}
      <div className="lg:col-span-6">
        <div className="border-b border-sand pb-6">
          {badgeLabel && (
            <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.22em] text-gold">
              {badgeLabel}
            </p>
          )}
          <h1 className="font-serif text-3xl font-normal leading-tight tracking-wide text-charcoal sm:text-4xl">
            {localizedName}
          </h1>

          <div className="mt-3 flex items-baseline gap-3">
            <span className="text-xl font-medium tracking-wide text-charcoal tabular-nums">
              {formatDZD(product.price_dzd, locale)}
            </span>
            {product.compare_at_price_dzd && product.compare_at_price_dzd > product.price_dzd && (
              <span className="text-sm text-taupe line-through tabular-nums">
                {formatDZD(product.compare_at_price_dzd, locale)}
              </span>
            )}
          </div>

          <p className="mt-4 text-sm leading-relaxed text-taupe">{localizedDesc}</p>

          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-taupe">
            <span>
              <strong className="font-medium text-charcoal">{copy.materialLabel} :</strong>{' '}
              {materialLabel}
            </span>
            {product.heel_height && (
              <span>
                <strong className="font-medium text-charcoal">{copy.heelLabel} :</strong>{' '}
                {product.heel_height}
              </span>
            )}
          </div>

          {isModal && (
            <div className="mt-3">
              <Link
                to={`/produits/${product.slug}`}
                onClick={onCloseModal}
                className="text-[11px] uppercase tracking-[0.16em] text-taupe underline decoration-sand underline-offset-4 transition-colors hover:text-charcoal"
              >
                {copy.viewDetails}
              </Link>
            </div>
          )}
        </div>

        {/* Color selector */}
        {colors.length > 0 && (
          <div className="border-b border-sand py-5">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="uppercase tracking-[0.16em] text-taupe">{copy.colorLabel}</span>
              <span className="font-medium text-charcoal">{localizedColorName}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {colors.map((color) => {
                const isSelected = color.nameFr === selectedColorFr
                return (
                  <button
                    key={color.nameFr}
                    type="button"
                    onClick={() => setSelectedColorFr(color.nameFr)}
                    aria-label={color.nameFr}
                    title={color.nameFr}
                    className={`flex h-8 w-8 items-center justify-center border p-0.5 transition-colors ${
                      isSelected ? 'border-charcoal' : 'border-sand hover:border-taupe'
                    }`}
                  >
                    <span
                      className="block h-full w-full border border-charcoal/10"
                      style={{ backgroundColor: color.hex }}
                    />
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* EU Size selector (36-41, crossing out 0-stock sizes) */}
        <div className="py-5">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="uppercase tracking-[0.16em] text-taupe">{copy.sizeLabel}</span>
            {selectedSize && (
              <span className="font-medium text-charcoal tabular-nums">EU {selectedSize}</span>
            )}
          </div>
          <div className="grid grid-cols-6 gap-2">
            {EU_SIZES.map((sz) => {
              const variant = variantsForColor.find((v) => v.size_eu === sz)
              const inStock = Boolean(variant && variant.stock_quantity > 0)
              const isSelected = selectedSize === sz && inStock
              return (
                <button
                  key={sz}
                  type="button"
                  disabled={!inStock}
                  onClick={() => setSelectedSize(sz)}
                  className={`relative border py-2.5 text-xs font-medium tabular-nums transition-colors ${
                    !inStock
                      ? 'cursor-not-allowed border-sand bg-linen/50 text-taupe/45 line-through'
                      : isSelected
                        ? 'border-charcoal bg-charcoal text-white'
                        : 'border-sand bg-white text-charcoal hover:border-charcoal'
                  }`}
                >
                  {sz}
                </button>
              )
            })}
          </div>

          {/* Quantity control */}
          {activeVariant && (
            <div className="mt-4 flex items-center justify-between border border-sand bg-white px-3.5 py-2 text-xs">
              <span className="uppercase tracking-[0.14em] text-taupe">
                {locale === 'ar' ? 'الكمية' : locale === 'en' ? 'Quantity' : 'Quantité'}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-7 w-7 items-center justify-center border border-sand text-charcoal hover:border-charcoal"
                  aria-label="Diminuer"
                >
                  <Minus className="h-3 w-3" strokeWidth={1.4} />
                </button>
                <span className="min-w-[1.5rem] text-center font-medium tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(10, activeVariant.stock_quantity, q + 1))
                  }
                  className="flex h-7 w-7 items-center justify-center border border-sand text-charcoal hover:border-charcoal"
                  aria-label="Augmenter"
                >
                  <Plus className="h-3 w-3" strokeWidth={1.4} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Direct 1-Step Algerian COD Form */}
        <div className="pt-1">
          <CodOrderForm
            productId={product.id}
            productName={product.name_fr}
            unitPrice={product.price_dzd}
            variantId={activeVariant?.id ?? null}
            colorName={activeColor?.nameFr ?? ''}
            sizeEu={selectedSize}
            quantity={quantity}
            wilayas={wilayas}
            whatsappNumber={whatsappNumber}
            selectionError={!activeVariant ? copy.selectSizeFirst : null}
            onContinue={onCloseModal}
          />
        </div>
      </div>
    </div>
  )
}
