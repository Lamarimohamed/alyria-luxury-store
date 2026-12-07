import React, { useState } from 'react'
import { Check, MessageCircle, Package, Search } from 'lucide-react'
import { ApiError, storeApi } from '@/lib/api'
import { formatDZD, toWhatsAppInternational } from '@/lib/format'
import { ORDER_STATUS_LABELS, UI_COPY } from '@/lib/i18n'
import type { OrderStatus, TrackedOrder } from '@/lib/types'
import { useStorefront } from './StorefrontProvider'

const STEPS: OrderStatus[] = ['nouvelle', 'confirmee', 'expediee', 'livree']

export function SuiviClient() {
  const { locale, settings } = useStorefront()
  const copy = UI_COPY[locale]

  const [orderRef, setOrderRef] = useState('')
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<TrackedOrder | null>(null)

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setResult(null)
    setLoading(true)

    try {
      const res = await storeApi.trackOrder(orderRef.trim(), phone.trim())
      setResult(res.order)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Aucune commande trouvée avec ces informations.',
      )
    } finally {
      setLoading(false)
    }
  }

  const whatsappUrl = `https://wa.me/${toWhatsAppInternational(settings.whatsapp_number)}`
  const currentStepIdx = result ? STEPS.indexOf(result.status) : -1

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:py-20">
      <div className="border-b border-sand pb-6 text-center">
        <p className="text-[10px] font-medium uppercase tracking-[0.26em] text-gold">ALYRIA</p>
        <h1 className="mt-2 font-serif text-3xl font-light tracking-wide text-charcoal sm:text-4xl">
          {copy.trackTitle}
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm text-taupe">{copy.trackSubtitle}</p>
      </div>

      <form onSubmit={handleTrack} className="mt-8 border border-sand bg-ivory p-6 sm:p-8">
        {error && (
          <div
            role="alert"
            className="mb-5 border border-crimson/40 bg-crimson/5 px-4 py-3 text-xs text-crimson"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-taupe">
              {copy.trackRefPlaceholder}
            </label>
            <input
              type="text"
              dir="ltr"
              value={orderRef}
              onChange={(e) => setOrderRef(e.target.value)}
              placeholder="ALY-261207-A1B2"
              required
              className="w-full border border-sand bg-white px-3.5 py-2.5 text-sm uppercase text-charcoal tabular-nums focus:border-charcoal focus:outline-none"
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
              placeholder="05 / 06 / 07 XX XX XX XX"
              required
              className="w-full border border-sand bg-white px-3.5 py-2.5 text-sm text-charcoal tabular-nums focus:border-charcoal focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-5 flex w-full items-center justify-center gap-2 border border-charcoal bg-charcoal px-6 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-charcoal/90 disabled:opacity-60"
        >
          <Search className="h-3.5 w-3.5" strokeWidth={1.4} />
          {loading ? copy.submitting : copy.trackButton}
        </button>
      </form>

      {result && (
        <div className="mt-8 border border-sand bg-linen/60 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand pb-4">
            <div className="flex items-center gap-2.5">
              <Package className="h-4 w-4 text-gold" strokeWidth={1.4} />
              <span className="font-semibold tracking-[0.06em] text-charcoal tabular-nums">
                {result.order_number}
              </span>
            </div>
            <span
              className={`border px-3 py-1 text-[10px] font-medium uppercase tracking-[0.16em] ${
                result.status === 'annulee'
                  ? 'border-crimson/40 bg-crimson/10 text-crimson'
                  : 'border-gold/50 bg-ivory text-charcoal'
              }`}
            >
              {ORDER_STATUS_LABELS[locale][result.status]}
            </span>
          </div>

          {result.status !== 'annulee' && (
            <div className="my-6 grid grid-cols-4 gap-2">
              {STEPS.map((step, idx) => {
                const done = idx <= currentStepIdx
                return (
                  <div key={step} className="text-center">
                    <div
                      className={`mx-auto flex h-7 w-7 items-center justify-center border text-[10px] ${
                        done
                          ? 'border-charcoal bg-charcoal text-ivory'
                          : 'border-sand bg-ivory text-taupe'
                      }`}
                    >
                      {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                    </div>
                    <p className="mt-2 text-[10px] uppercase tracking-[0.1em] text-taupe">
                      {ORDER_STATUS_LABELS[locale][step]}
                    </p>
                  </div>
                )
              })}
            </div>
          )}

          <div className="space-y-2 border-t border-sand pt-4 text-xs text-taupe">
            <div className="flex justify-between gap-4">
              <span>{copy.summaryProduct}</span>
              <span className="text-end text-charcoal">
                {result.product_snapshot_name} ({result.color_name}, EU {result.size_eu}
                {result.quantity > 1 ? ` ×${result.quantity}` : ''})
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span>{copy.wilaya}</span>
              <span className="text-charcoal">
                {result.wilaya_code} -{' '}
                {locale === 'ar'
                  ? result.wilaya_name_ar || result.wilaya_name_fr
                  : result.wilaya_name_fr}
              </span>
            </div>
            <div className="flex justify-between gap-4 border-t border-sand pt-3 text-sm">
              <span className="uppercase tracking-[0.12em] text-charcoal">{copy.summaryTotal}</span>
              <span className="font-serif text-xl text-charcoal tabular-nums">
                {formatDZD(result.total_dzd, locale)}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="mt-10 border border-sand bg-ivory p-6 text-center">
        <p className="text-xs text-taupe">Besoin d&apos;assistance pour votre commande ?</p>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-2 border border-charcoal px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-charcoal transition-colors hover:bg-linen"
        >
          <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.4} />
          WhatsApp Boutique
        </a>
      </div>
    </div>
  )
}
