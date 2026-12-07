'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Check, ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react'
import { formatDZD } from '@/lib/format'
import { BADGE_LABELS, MATERIAL_LABELS, UI_COPY } from '@/lib/i18n'
import { trackMetaViewContent } from '@/lib/meta-pixel'
import type { StorefrontProduct, StorefrontWilaya } from '@/lib/storefront-data'
import { CodOrderForm } from './CodOrderForm'
import { useStorefront } from './StorefrontProvider'

interface ProductDetailViewProps {
  product: StorefrontProduct
  wilayas: StorefrontWilaya[]
  whatsappNumber: string
  isModal?: boolean
  onCloseModal?: () => void
}

export function ProductDetailView({
  product,
  wilayas,
  whatsappNumber,
  isModal = false,
  onCloseModal,
}: ProductDetailViewProps) {
  const { locale, addToBag, setBagOpen } = useStorefront()
  const copy = UI_COPY[locale]

  const [activeImageIdx, setActiveImageIdx] = useState(0)
  const [selectedColorIdx, setSelectedColorIdx] = useState(0)
  const firstAvailableSize = useMemo(
    () => product.sizes.find((s) => s.inStock)?.size ?? '',
    [product.sizes],
  )
  const [selectedSize, setSelectedSize] = useState<string>(firstAvailableSize)
  const [justAdded, setJustAdded] = useState(false)
  const touchStartX = useRef<number | null>(null)

  useEffect(() => {
    trackMetaViewContent({
      id: product.id,
      name: product.name,
      category: product.category,
      price: product.price,
    })
  }, [product.id, product.name, product.category, product.price])

  const localizedName =
    locale === 'ar' ? product.nameAr : locale === 'en' ? product.nameEn : product.name
  const localizedDesc =
    locale === 'ar'
      ? product.descriptionAr
      : locale === 'en'
        ? product.descriptionEn
        : product.description

  const activeColor = product.colors[selectedColorIdx] ?? product.colors[0]
  const localizedColorName = activeColor
    ? locale === 'ar'
      ? activeColor.nameAr
      : locale === 'en'
        ? activeColor.nameEn
        : activeColor.name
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

  const handleAddToBag = () => {
    if (!selectedSize || !activeColor) return
    addToBag({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      nameAr: product.nameAr,
      nameEn: product.nameEn,
      imageUrl: images[0]?.url ?? '',
      imageAlt: images[0]?.alt ?? product.name,
      color: activeColor.name,
      colorHex: activeColor.hex,
      size: selectedSize,
      price: product.price,
      quantity: 1,
    })
    setJustAdded(true)
    window.setTimeout(() => setJustAdded(false), 1800)
    if (isModal && onCloseModal) {
      onCloseModal()
      setBagOpen(true)
    }
  }

  const orderItems = useMemo(
    () => [
      {
        productId: product.id,
        productName: product.name,
        color: activeColor?.name ?? 'Noir',
        size: selectedSize,
        quantity: 1,
        unitPrice: product.price,
      },
    ],
    [product.id, product.name, product.price, activeColor, selectedSize],
  )

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
      {/* Gallery column */}
      <div className="lg:col-span-6">
        <div className="lg:sticky lg:top-24">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative aspect-[3/4] w-full overflow-hidden border border-sand bg-linen"
          >
            {activeImage ? (
              <Image
                src={activeImage.url}
                alt={activeImage.alt || localizedName}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                priority={!isModal}
                className="object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs uppercase tracking-[0.2em] text-taupe">
                ALYRIA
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
                  <Image
                    src={img.url}
                    alt={img.alt || `${localizedName} ${idx + 1}`}
                    fill
                    sizes="120px"
                    className="object-cover"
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
              {formatDZD(product.price, locale)}
            </span>
            {product.oldPrice && product.oldPrice > product.price && (
              <span className="text-sm text-taupe line-through tabular-nums">
                {formatDZD(product.oldPrice, locale)}
              </span>
            )}
          </div>

          <p className="mt-4 text-sm leading-relaxed text-taupe">{localizedDesc}</p>

          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-taupe">
            <span>
              <strong className="font-medium text-charcoal">{copy.materialLabel} :</strong>{' '}
              {materialLabel}
            </span>
            {product.heelHeight && (
              <span>
                <strong className="font-medium text-charcoal">{copy.heelLabel} :</strong>{' '}
                {product.heelHeight}
              </span>
            )}
          </div>

          {isModal && (
            <div className="mt-3">
              <Link
                href={`/produits/${product.slug}`}
                onClick={onCloseModal}
                className="text-[11px] uppercase tracking-[0.16em] text-taupe underline decoration-sand underline-offset-4 transition-colors hover:text-charcoal"
              >
                {copy.viewDetails}
              </Link>
            </div>
          )}
        </div>

        {/* Color selector */}
        {product.colors.length > 0 && (
          <div className="border-b border-sand py-5">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="uppercase tracking-[0.16em] text-taupe">{copy.colorLabel}</span>
              <span className="font-medium text-charcoal">{localizedColorName}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {product.colors.map((color, idx) => {
                const isSelected = idx === selectedColorIdx
                return (
                  <button
                    key={color.id || color.name}
                    type="button"
                    onClick={() => setSelectedColorIdx(idx)}
                    aria-label={color.name}
                    title={color.name}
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

        {/* EU Size selector */}
        <div className="py-5">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="uppercase tracking-[0.16em] text-taupe">{copy.sizeLabel}</span>
            {selectedSize && (
              <span className="font-medium text-charcoal tabular-nums">EU {selectedSize}</span>
            )}
          </div>
          <div className="grid grid-cols-6 gap-2">
            {product.sizes.map((entry) => {
              const isSelected = selectedSize === entry.size
              return (
                <button
                  key={entry.id || entry.size}
                  type="button"
                  disabled={!entry.inStock}
                  onClick={() => setSelectedSize(entry.size)}
                  className={`relative border py-2.5 text-xs font-medium tabular-nums transition-colors ${
                    !entry.inStock
                      ? 'cursor-not-allowed border-sand bg-linen/50 text-taupe/45 line-through'
                      : isSelected
                        ? 'border-charcoal bg-charcoal text-white'
                        : 'border-sand bg-white text-charcoal hover:border-charcoal'
                  }`}
                >
                  {entry.size}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            disabled={!selectedSize}
            onClick={handleAddToBag}
            className="mt-4 flex w-full items-center justify-center gap-2 border border-sand bg-linen px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-charcoal transition-colors hover:border-charcoal disabled:opacity-50"
          >
            {justAdded ? (
              <>
                <Check className="h-3.5 w-3.5 text-gold" strokeWidth={1.6} />
                {copy.addedToBag}
              </>
            ) : (
              <>
                <ShoppingBag className="h-3.5 w-3.5" strokeWidth={1.3} />
                {copy.addToBag}
              </>
            )}
          </button>
        </div>

        {/* Direct 1-Step Algerian COD Form */}
        <div className="pt-2">
          <CodOrderForm
            items={orderItems}
            wilayas={wilayas}
            whatsappNumber={whatsappNumber}
            selectionError={!selectedSize ? copy.selectSizeFirst : null}
            onContinue={onCloseModal}
          />
        </div>
      </div>
    </div>
  )
}
