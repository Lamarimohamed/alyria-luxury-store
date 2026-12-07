'use client'

import React, { useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Menu, MessageCircle, Minus, Plus, ShoppingBag, X } from 'lucide-react'
import { formatDZD, toWhatsAppInternational } from '@/lib/format'
import { UI_COPY, type Locale } from '@/lib/i18n'
import type { StorefrontSettingsData, StorefrontWilaya } from '@/lib/storefront-data'
import { CodOrderForm } from './CodOrderForm'
import { MetaPixel } from './MetaPixel'
import { useStorefront } from './StorefrontProvider'

function InstagramMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

interface StorefrontShellProps {
  settings: StorefrontSettingsData
  wilayas: StorefrontWilaya[]
  children: React.ReactNode
}

const LOCALES: Locale[] = ['fr', 'ar', 'en']

export function StorefrontShell({ settings, wilayas, children }: StorefrontShellProps) {
  const {
    locale,
    setLocale,
    bagItems,
    bagCount,
    bagOpen,
    setBagOpen,
    updateBagQuantity,
    removeFromBag,
    clearBag,
  } = useStorefront()

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const copy = UI_COPY[locale]

  const announcement =
    locale === 'ar'
      ? settings.announcementAr
      : locale === 'en'
        ? settings.announcementEn
        : settings.announcementFr

  const whatsappUrl = `https://wa.me/${toWhatsAppInternational(settings.whatsappNumber)}`

  const bagOrderItems = useMemo(
    () =>
      bagItems.map((item) => ({
        productId: item.productId,
        productName: item.name,
        color: item.color,
        size: item.size,
        quantity: item.quantity,
        unitPrice: item.price,
      })),
    [bagItems],
  )

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-charcoal">
      <MetaPixel pixelId={settings.metaPixelId} />
      {/* 1. Top Announcement Bar */}
      <div className="bg-charcoal px-4 py-2 text-center text-[11px] font-normal tracking-[0.14em] text-ivory">
        <p className="mx-auto max-w-7xl truncate">{announcement}</p>
      </div>

      {/* 2. Minimalist Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-sand bg-ivory/95 backdrop-blur-xs">
        <div className="mx-auto grid max-w-7xl grid-cols-3 items-center px-4 py-3.5 sm:px-6 lg:px-10">
          {/* Left: Navigation (Desktop) / Menu Trigger (Mobile) */}
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Menu"
              className="flex h-9 w-9 items-center justify-center text-charcoal lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" strokeWidth={1.3} />
              ) : (
                <Menu className="h-5 w-5" strokeWidth={1.3} />
              )}
            </button>

            <nav className="hidden items-center gap-7 lg:flex" aria-label="Navigation principale">
              <Link
                href="/#collection"
                className="text-[11px] font-medium uppercase tracking-[0.16em] text-charcoal transition-colors hover:text-gold"
              >
                {copy.navCollection}
              </Link>
              <Link
                href="/#nouveautes"
                className="text-[11px] font-medium uppercase tracking-[0.16em] text-taupe transition-colors hover:text-charcoal"
              >
                {copy.navNew}
              </Link>
              <Link
                href="/suivi"
                className="text-[11px] font-medium uppercase tracking-[0.16em] text-taupe transition-colors hover:text-charcoal"
              >
                {copy.navTrack}
              </Link>
            </nav>
          </div>

          {/* Center: ALYRIA Brand Wordmark / Logo Slot */}
          <div className="flex justify-center">
            <Link href="/" className="group flex flex-col items-center text-center">
              {settings.brandLogo ? (
                <Image
                  src={settings.brandLogo.url}
                  alt="ALYRIA"
                  width={132}
                  height={40}
                  priority
                  className="h-8 w-auto object-contain sm:h-9"
                />
              ) : (
                <span className="font-serif text-2xl font-light tracking-[0.26em] text-charcoal sm:text-[28px]">
                  ALYRIA
                </span>
              )}
              <span className="mt-0.5 text-[8px] font-medium uppercase tracking-[0.34em] text-taupe transition-colors group-hover:text-gold sm:text-[9px]">
                {copy.brandSubtitle}
              </span>
            </Link>
          </div>

          {/* Right: Language Toggle & Bag */}
          <div className="flex items-center justify-end gap-3 sm:gap-5">
            <div
              className="flex items-center gap-1 border border-sand bg-ivory px-1.5 py-1"
              role="group"
              aria-label="Langue"
            >
              {LOCALES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  className={`px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] transition-colors ${
                    locale === code
                      ? 'bg-charcoal text-ivory'
                      : 'text-taupe hover:text-charcoal'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setBagOpen(true)}
              aria-label={copy.bagTitle}
              className="relative flex items-center gap-1.5 py-1 text-charcoal transition-colors hover:text-gold"
            >
              <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.3} />
              <span className="text-[11px] font-medium tabular-nums">({bagCount})</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav className="border-t border-sand bg-ivory px-6 py-5 lg:hidden">
            <div className="flex flex-col gap-4">
              <Link
                href="/#collection"
                onClick={() => setMobileMenuOpen(false)}
                className="text-xs font-medium uppercase tracking-[0.18em] text-charcoal"
              >
                {copy.navCollection}
              </Link>
              <Link
                href="/#nouveautes"
                onClick={() => setMobileMenuOpen(false)}
                className="text-xs font-medium uppercase tracking-[0.18em] text-taupe"
              >
                {copy.navNew}
              </Link>
              <Link
                href="/suivi"
                onClick={() => setMobileMenuOpen(false)}
                className="text-xs font-medium uppercase tracking-[0.18em] text-taupe"
              >
                {copy.navTrack}
              </Link>
            </div>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Clean Editorial Footer */}
      <footer className="border-t border-sand bg-linen/50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <p className="font-serif text-2xl font-light tracking-[0.26em] text-charcoal">
                ALYRIA
              </p>
              <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.34em] text-gold">
                {copy.brandSubtitle}
              </p>
              <p className="mt-4 max-w-sm text-xs leading-relaxed text-taupe">
                {copy.footerTagline}
              </p>
            </div>

            <div className="md:col-span-4">
              <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-taupe">
                {copy.footerFollow}
              </p>
              <div className="mt-4 flex flex-col gap-3 text-xs">
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2.5 text-charcoal transition-colors hover:text-gold"
                >
                  <InstagramMark className="h-4 w-4" />
                  <span>@alyria.world</span>
                </a>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2.5 text-charcoal transition-colors hover:text-gold"
                >
                  <MessageCircle className="h-4 w-4" strokeWidth={1.3} />
                  <span>WhatsApp Boutique</span>
                </a>
              </div>
            </div>

            <div className="md:col-span-3">
              <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-taupe">
                {copy.footerContact}
              </p>
              <div className="mt-4 flex flex-col gap-3 text-xs">
                <Link
                  href="/suivi"
                  className="text-charcoal transition-colors hover:text-gold"
                >
                  {copy.navTrack}
                </Link>
                <span className="text-taupe">{settings.contactEmail}</span>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-sand pt-6 text-[11px] text-taupe">
            <p>© {new Date().getFullYear()} ALYRIA — Women&apos;s World. Algérie.</p>
            <Link
              href="/admin"
              className="text-[11px] tracking-[0.12em] text-taupe/70 transition-colors hover:text-charcoal"
            >
              {copy.footerAdmin}
            </Link>
          </div>
        </div>
      </footer>

      {/* Shopping Bag Drawer */}
      {bagOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-charcoal/40">
          <button
            type="button"
            aria-label="Fermer"
            onClick={() => setBagOpen(false)}
            className="flex-1 cursor-default"
          />
          <aside className="flex h-full w-full max-w-lg flex-col border-s border-sand bg-ivory">
            <div className="flex items-center justify-between border-b border-sand px-6 py-4">
              <div>
                <h2 className="font-serif text-xl font-normal tracking-wide text-charcoal">
                  {copy.bagTitle}
                </h2>
                <p className="text-[11px] text-taupe tabular-nums">
                  {bagCount} {bagCount > 1 ? 'articles' : 'article'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBagOpen(false)}
                aria-label="Fermer le panier"
                className="flex h-9 w-9 items-center justify-center border border-sand text-charcoal transition-colors hover:border-charcoal"
              >
                <X className="h-4 w-4" strokeWidth={1.3} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {bagItems.length === 0 ? (
                <div className="flex h-56 flex-col items-center justify-center text-center">
                  <ShoppingBag className="mb-3 h-7 w-7 text-sand" strokeWidth={1.2} />
                  <p className="text-sm text-taupe">{copy.bagEmpty}</p>
                </div>
              ) : (
                <div className="space-y-6">
                  <ul className="divide-y divide-sand border-b border-sand pb-5">
                    {bagItems.map((item) => {
                      const itemName =
                        locale === 'ar'
                          ? item.nameAr
                          : locale === 'en'
                            ? item.nameEn
                            : item.name
                      return (
                        <li key={item.key} className="flex gap-4 py-4 first:pt-0">
                          <div className="relative h-24 w-[72px] shrink-0 overflow-hidden border border-sand bg-linen">
                            {item.imageUrl && (
                              <Image
                                src={item.imageUrl}
                                alt={item.imageAlt || itemName}
                                fill
                                sizes="72px"
                                className="object-cover"
                              />
                            )}
                          </div>
                          <div className="flex flex-1 flex-col justify-between">
                            <div>
                              <p className="font-serif text-base text-charcoal">{itemName}</p>
                              <p className="mt-0.5 text-xs text-taupe">
                                {item.color} • EU {item.size}
                              </p>
                            </div>
                            <div className="mt-2 flex items-center justify-between">
                              <div className="flex items-center border border-sand bg-white">
                                <button
                                  type="button"
                                  onClick={() => updateBagQuantity(item.key, item.quantity - 1)}
                                  className="px-2 py-1 text-charcoal hover:bg-linen"
                                  aria-label="Diminuer"
                                >
                                  <Minus className="h-3 w-3" strokeWidth={1.4} />
                                </button>
                                <span className="px-2.5 text-xs tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateBagQuantity(item.key, item.quantity + 1)}
                                  className="px-2 py-1 text-charcoal hover:bg-linen"
                                  aria-label="Augmenter"
                                >
                                  <Plus className="h-3 w-3" strokeWidth={1.4} />
                                </button>
                              </div>

                              <div className="flex items-center gap-3">
                                <span className="text-xs font-medium text-charcoal tabular-nums">
                                  {formatDZD(item.price * item.quantity, locale)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => removeFromBag(item.key)}
                                  className="text-[11px] text-taupe underline hover:text-charcoal"
                                >
                                  {copy.bagRemove}
                                </button>
                              </div>
                            </div>
                          </div>
                        </li>
                      )
                    })}
                  </ul>

                  <CodOrderForm
                    items={bagOrderItems}
                    wilayas={wilayas}
                    whatsappNumber={settings.whatsappNumber}
                    onOrderConfirmed={() => clearBag()}
                    onContinue={() => setBagOpen(false)}
                  />
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
