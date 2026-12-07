'use client'

import React, { useState, useTransition } from 'react'
import { MessageCircle, PackageCheck, Search } from 'lucide-react'
import { trackCodOrder, type TrackedOrderResult } from '@/actions/orders'
import { formatDZD, toWhatsAppInternational } from '@/lib/format'
import { ORDER_STATUS_LABELS, UI_COPY } from '@/lib/i18n'
import type { StorefrontSettingsData } from '@/lib/storefront-data'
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

interface SuiviClientProps {
  settings: StorefrontSettingsData
}

export function SuiviClient({ settings }: SuiviClientProps) {
  const { locale } = useStorefront()
  const copy = UI_COPY[locale]

  const [orderRef, setOrderRef] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<TrackedOrderResult['order'] | null>(null)
  const [isPending, startTransition] = useTransition()

  const whatsappUrl = `https://wa.me/${toWhatsAppInternational(settings.whatsappNumber)}`

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setResult(null)

    startTransition(async () => {
      const res = await trackCodOrder({ orderRef, phone })
      if (!res.ok) {
        setError(res.error)
        return
      }
      setResult(res.order)
    })
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-10 lg:py-20">
      <div className="mb-12 border-b border-sand pb-8">
        <p className="text-[10px] font-medium uppercase tracking-[0.26em] text-gold">
          ALYRIA — SERVICE CLIENT
        </p>
        <h1 className="mt-3 font-serif text-4xl font-light tracking-wide text-charcoal sm:text-5xl">
          {copy.trackTitle}
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-taupe">
          {copy.trackSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Order Tracking Lookup */}
        <div className="lg:col-span-7">
          <form onSubmit={handleSubmit} className="border border-sand bg-ivory p-6 sm:p-8">
            <div className="space-y-5">
              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-taupe">
                  {copy.orderRefLabel}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={orderRef}
                  onChange={(e) => setOrderRef(e.target.value)}
                  placeholder={copy.trackRefPlaceholder}
                  className="w-full border border-sand bg-white px-3.5 py-3 text-sm uppercase tracking-wider text-charcoal placeholder:normal-case placeholder:tracking-normal placeholder:text-taupe/55 focus:border-charcoal focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-taupe">
                  {copy.phone}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={copy.phonePlaceholder}
                  className="w-full border border-sand bg-white px-3.5 py-3 text-sm text-charcoal tabular-nums placeholder:text-taupe/55 focus:border-charcoal focus:outline-none"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="border border-crimson/40 bg-crimson/5 px-4 py-3 text-xs text-crimson"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isPending}
                className="flex w-full items-center justify-center gap-2 border border-charcoal bg-charcoal px-6 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-white transition-colors hover:bg-charcoal/90 disabled:opacity-60"
              >
                <Search className="h-3.5 w-3.5" strokeWidth={1.4} />
                {isPending ? copy.trackSearching : copy.trackButton}
              </button>
            </div>
          </form>

          {result && (
            <div className="mt-6 border border-gold/60 bg-linen/60 p-6">
              <div className="flex items-center gap-3 border-b border-sand pb-4">
                <PackageCheck className="h-5 w-5 text-gold" strokeWidth={1.3} />
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-taupe">
                    {result.orderRef}
                  </p>
                  <p className="font-serif text-xl text-charcoal">
                    {ORDER_STATUS_LABELS[locale][result.status]}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-xs text-taupe">
                <div className="flex justify-between gap-4">
                  <span>{copy.summaryProduct}</span>
                  <span className="text-end text-charcoal">{result.productSummary}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span>{copy.wilaya}</span>
                  <span className="text-charcoal">{result.wilayaLabel}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span>{copy.deliveryType}</span>
                  <span className="text-charcoal">
                    {result.deliveryType === 'stop-desk' ? copy.stopDesk : copy.homeDelivery}
                  </span>
                </div>
                <div className="flex justify-between gap-4 border-t border-sand pt-2.5 text-sm">
                  <span className="text-charcoal">{copy.summaryTotal}</span>
                  <span className="font-serif text-lg text-charcoal tabular-nums">
                    {formatDZD(result.totalAmount, locale)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Direct Contact Panel */}
        <div className="lg:col-span-5">
          <div className="border border-sand bg-linen/50 p-6 sm:p-8">
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-gold">
              ALYRIA CONCIERGE
            </p>
            <h2 className="mt-2 font-serif text-2xl font-normal text-charcoal">
              {copy.directAssistance}
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-taupe">
              {copy.directAssistanceDesc}
            </p>

            <div className="mt-6 space-y-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2.5 border border-charcoal bg-charcoal px-5 py-3 text-xs font-medium uppercase tracking-[0.16em] text-white transition-colors hover:bg-charcoal/90"
              >
                <MessageCircle className="h-4 w-4" strokeWidth={1.3} />
                <span>WhatsApp ALYRIA</span>
              </a>
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2.5 border border-charcoal bg-ivory px-5 py-3 text-xs font-medium uppercase tracking-[0.16em] text-charcoal transition-colors hover:bg-linen"
              >
                  <InstagramMark className="h-4 w-4" />
                <span>Instagram @alyria.world</span>
              </a>
            </div>

            <div className="mt-8 border-t border-sand pt-5 text-xs text-taupe">
              <p className="uppercase tracking-[0.16em] text-[10px] text-charcoal">
                Email
              </p>
              <p className="mt-1">{settings.contactEmail}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
