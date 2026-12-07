'use client'

import React, { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, MessageCircle, Truck, Building2 } from 'lucide-react'
import {
  submitCodOrder,
  type ConfirmedOrderPayload,
  type OrderItemInput,
} from '@/actions/orders'
import {
  buildProductWhatsAppUrl,
  formatDZD,
  isValidAlgerianMobile,
  toWhatsAppInternational,
} from '@/lib/format'
import { UI_COPY } from '@/lib/i18n'
import { trackMetaPurchase } from '@/lib/meta-pixel'
import type { StorefrontWilaya } from '@/lib/storefront-data'
import { useStorefront } from './StorefrontProvider'

interface CodOrderFormProps {
  items: Array<
    OrderItemInput & {
      productName: string
      unitPrice: number
    }
  >
  wilayas: StorefrontWilaya[]
  whatsappNumber: string
  selectionError?: string | null
  onOrderConfirmed?: (order: ConfirmedOrderPayload) => void
  onContinue?: () => void
}

export function CodOrderForm({
  items,
  wilayas,
  whatsappNumber,
  selectionError,
  onOrderConfirmed,
  onContinue,
}: CodOrderFormProps) {
  const { locale, trafficSource } = useStorefront()
  const router = useRouter()
  const copy = UI_COPY[locale]
  const formLoadedAtRef = useRef<number>(0)

  useEffect(() => {
    formLoadedAtRef.current = Date.now()
  }, [])

  const defaultWilayaId = useMemo(() => {
    const alger = wilayas.find((w) => w.code === '16')
    return alger?.id ?? wilayas[0]?.id ?? ''
  }, [wilayas])

  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [wilayaId, setWilayaId] = useState(defaultWilayaId)
  const [deliveryType, setDeliveryType] = useState<'stop-desk' | 'domicile'>('domicile')
  const [commune, setCommune] = useState('')
  const [customerNote, setCustomerNote] = useState('')
  const [honeypotWebsite, setHoneypotWebsite] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrderPayload | null>(null)
  const [isPending, startTransition] = useTransition()

  const selectedWilaya = useMemo(
    () => wilayas.find((w) => w.id === wilayaId) ?? null,
    [wilayas, wilayaId],
  )

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [items],
  )

  const deliveryFee = useMemo(() => {
    if (!selectedWilaya) return 0
    return deliveryType === 'stop-desk'
      ? selectedWilaya.stopDeskFee
      : selectedWilaya.homeDeliveryFee
  }, [selectedWilaya, deliveryType])

  const totalAmount = subtotal + deliveryFee

  const whatsappDirectUrl = useMemo(() => {
    if (items.length === 1) {
      const first = items[0]
      return buildProductWhatsAppUrl({
        whatsappNumber,
        productName: first.productName,
        color: first.color,
        size: first.size || 'À préciser',
        price: first.unitPrice,
        quantity: first.quantity,
        wilaya: selectedWilaya?.displayLabel,
        deliveryType,
      })
    }
    const lines = [
      'Bonjour ALYRIA,',
      'Je souhaite commander :',
      ...items.map(
        (i) =>
          `- ${i.productName} (${i.color}, T.${i.size}, ×${i.quantity}) — ${formatDZD(
            i.unitPrice * i.quantity,
            'fr',
          )}`,
      ),
    ]
    if (selectedWilaya) {
      lines.push(`- Wilaya : ${selectedWilaya.displayLabel}`)
      lines.push(
        `- Livraison : ${deliveryType === 'stop-desk' ? 'Stop Desk' : 'À Domicile'} (${formatDZD(
          deliveryFee,
          'fr',
        )})`,
      )
    }
    lines.push(`- Total : ${formatDZD(totalAmount, 'fr')}`)
    return `https://wa.me/${toWhatsAppInternational(whatsappNumber)}?text=${encodeURIComponent(
      lines.join('\n'),
    )}`
  }, [items, whatsappNumber, selectedWilaya, deliveryType, deliveryFee, totalAmount])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (selectionError) {
      setFormError(selectionError)
      return
    }

    const nextErrors: Record<string, string> = {}
    if (customerName.trim().length < 3) {
      nextErrors.customerName =
        locale === 'ar'
          ? 'يرجى إدخال الاسم الكامل.'
          : locale === 'en'
            ? 'Please enter your full name.'
            : 'Veuillez saisir votre nom complet.'
    }
    if (!isValidAlgerianMobile(phone)) {
      nextErrors.phone =
        locale === 'ar'
          ? 'رقم هاتف جزائري غير صالح (يبدأ بـ 05 أو 06 أو 07 ويتكون من 10 أرقام).'
          : locale === 'en'
            ? 'Enter a valid Algerian mobile number (10 digits starting with 05, 06, or 07).'
            : 'Numéro algérien invalide (10 chiffres commençant par 05, 06 ou 07).'
    }
    if (!wilayaId) {
      nextErrors.wilayaId =
        locale === 'ar'
          ? 'يرجى اختيار الولاية.'
          : locale === 'en'
            ? 'Please select your Wilaya.'
            : 'Veuillez sélectionner votre wilaya.'
    }
    if (commune.trim().length < 2) {
      nextErrors.commune =
        locale === 'ar'
          ? 'يرجى كتابة البلدية أو العنوان.'
          : locale === 'en'
            ? 'Please enter your commune or address.'
            : 'Veuillez préciser votre commune ou adresse.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }
    setFieldErrors({})

    startTransition(async () => {
      const res = await submitCodOrder({
        customerName,
        phone,
        wilayaId,
        deliveryType,
        commune,
        customerNote: customerNote || undefined,
        locale,
        source: trafficSource,
        website: honeypotWebsite,
        formLoadedAt: formLoadedAtRef.current,
        items: items.map((i) => ({
          productId: i.productId,
          color: i.color,
          size: i.size,
          quantity: i.quantity,
        })),
      })

      if (!res.ok) {
        setFormError(res.error)
        if (res.fieldErrors) {
          setFieldErrors(res.fieldErrors)
        }
        return
      }

      trackMetaPurchase({
        orderRef: res.order.orderRef,
        totalAmount: res.order.totalAmount,
        contentIds: items.map((i) => i.productId),
        contentName: res.order.productSummary,
        numItems: items.reduce((sum, i) => sum + i.quantity, 0),
      })

      setConfirmedOrder(res.order)
      onOrderConfirmed?.(res.order)
      router.refresh()
    })
  }

  if (confirmedOrder) {
    const waReceiptUrl = `https://wa.me/${toWhatsAppInternational(
      whatsappNumber,
    )}?text=${encodeURIComponent(
      [
        `Bonjour ALYRIA, je viens de passer la commande ${confirmedOrder.orderRef}.`,
        `Articles : ${confirmedOrder.productSummary}`,
        `Wilaya : ${confirmedOrder.wilayaLabel} (${
          confirmedOrder.deliveryType === 'stop-desk' ? 'Stop Desk' : 'À Domicile'
        })`,
        `Total COD : ${formatDZD(confirmedOrder.totalAmount, 'fr')}`,
      ].join('\n'),
    )}`

    return (
      <div className="border border-sand bg-linen/70 p-6 sm:p-7">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center border border-gold bg-ivory text-gold">
            <Check className="h-4 w-4" strokeWidth={1.5} />
          </span>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-gold">
              ALYRIA
            </p>
            <h3 className="font-serif text-2xl font-normal text-charcoal">
              {copy.orderConfirmedTitle}
            </h3>
          </div>
        </div>

        <p className="mb-5 text-sm leading-relaxed text-taupe">
          {copy.orderConfirmedSubtitle}
        </p>

        <div className="mb-5 border border-sand bg-ivory p-4 text-sm">
          <div className="flex items-center justify-between border-b border-sand pb-3">
            <span className="text-[11px] uppercase tracking-[0.14em] text-taupe">
              {copy.orderRefLabel}
            </span>
            <span className="font-semibold tracking-[0.06em] text-charcoal tabular-nums">
              {confirmedOrder.orderRef}
            </span>
          </div>
          <div className="mt-3 space-y-1.5 text-xs text-taupe">
            <div className="flex justify-between gap-4">
              <span>{copy.fullName}</span>
              <span className="text-charcoal">{confirmedOrder.customerName}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span>{copy.phone}</span>
              <span className="text-charcoal tabular-nums">{confirmedOrder.phone}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span>{copy.wilaya}</span>
              <span className="text-charcoal">{confirmedOrder.wilayaLabel}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span>{copy.summaryProduct}</span>
              <span className="text-end text-charcoal">{confirmedOrder.productSummary}</span>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-sand pt-3">
            <span className="text-xs uppercase tracking-[0.12em] text-charcoal">
              {copy.summaryTotal}
            </span>
            <span className="font-serif text-xl text-charcoal tabular-nums">
              {formatDZD(confirmedOrder.totalAmount, locale)}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <a
            href={waReceiptUrl}
            target="_blank"
            rel="noreferrer"
            className="flex flex-1 items-center justify-center gap-2 border border-charcoal bg-charcoal px-5 py-3 text-xs font-medium uppercase tracking-[0.16em] text-white transition-colors hover:bg-charcoal/90"
          >
            <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
            {copy.shareWhatsapp}
          </a>
          {onContinue && (
            <button
              type="button"
              onClick={onContinue}
              className="flex-1 border border-sand bg-ivory px-5 py-3 text-xs font-medium uppercase tracking-[0.16em] text-charcoal transition-colors hover:border-charcoal"
            >
              {copy.continueShopping}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="relative border border-sand bg-ivory p-5 sm:p-6">
      <div className="mb-5 border-b border-sand pb-4">
        <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-gold">
          58 WILAYAS • COD
        </p>
        <h3 className="mt-1 font-serif text-xl font-normal tracking-wide text-charcoal">
          {copy.codTitle}
        </h3>
        <p className="mt-1 text-xs text-taupe">{copy.codSubtitle}</p>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-4 border border-crimson/40 bg-crimson/5 px-3.5 py-2.5 text-xs text-crimson"
        >
          {formError}
        </div>
      )}

      <div className="space-y-4">
        {/* Hidden honeypot field — invisible to human visitors, traps automated bots */}
        <div aria-hidden="true" className="sr-only">
          <label htmlFor="alyria-website-field">Website</label>
          <input
            id="alyria-website-field"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypotWebsite}
            onChange={(e) => setHoneypotWebsite(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-taupe">
              {copy.fullName} *
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={copy.fullNamePlaceholder}
              autoComplete="name"
              className="w-full border border-sand bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-taupe/55 focus:border-charcoal focus:outline-none"
            />
            {fieldErrors.customerName && (
              <p className="mt-1 text-[11px] text-crimson">{fieldErrors.customerName}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-taupe">
              {copy.phone} *
            </label>
            <input
              type="tel"
              inputMode="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={copy.phonePlaceholder}
              autoComplete="tel"
              className="w-full border border-sand bg-white px-3.5 py-2.5 text-sm text-charcoal tabular-nums placeholder:text-taupe/55 focus:border-charcoal focus:outline-none"
            />
            {fieldErrors.phone && (
              <p className="mt-1 text-[11px] text-crimson">{fieldErrors.phone}</p>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-taupe">
            {copy.wilaya} *
          </label>
          <select
            value={wilayaId}
            onChange={(e) => setWilayaId(e.target.value)}
            className="w-full border border-sand bg-white px-3.5 py-2.5 text-sm text-charcoal focus:border-charcoal focus:outline-none"
          >
            <option value="">{copy.selectWilaya}</option>
            {wilayas.map((w) => (
              <option key={w.id} value={w.id}>
                {locale === 'ar' ? `${w.code} - ${w.nameAr}` : `${w.code} - ${w.name}`}
              </option>
            ))}
          </select>
          {fieldErrors.wilayaId && (
            <p className="mt-1 text-[11px] text-crimson">{fieldErrors.wilayaId}</p>
          )}
        </div>

        <div>
          <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-taupe">
            {copy.deliveryType} *
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setDeliveryType('stop-desk')}
              className={`flex flex-col items-start border px-3.5 py-3 text-start transition-colors ${
                deliveryType === 'stop-desk'
                  ? 'border-charcoal bg-linen text-charcoal'
                  : 'border-sand bg-white text-taupe hover:border-taupe'
              }`}
            >
              <span className="flex items-center gap-1.5 text-xs font-medium text-charcoal">
                <Building2 className="h-3.5 w-3.5" strokeWidth={1.3} />
                {copy.stopDesk}
              </span>
              <span className="mt-1 text-xs tabular-nums text-taupe">
                {selectedWilaya ? formatDZD(selectedWilaya.stopDeskFee, locale) : '—'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDeliveryType('domicile')}
              className={`flex flex-col items-start border px-3.5 py-3 text-start transition-colors ${
                deliveryType === 'domicile'
                  ? 'border-charcoal bg-linen text-charcoal'
                  : 'border-sand bg-white text-taupe hover:border-taupe'
              }`}
            >
              <span className="flex items-center gap-1.5 text-xs font-medium text-charcoal">
                <Truck className="h-3.5 w-3.5" strokeWidth={1.3} />
                {copy.homeDelivery}
              </span>
              <span className="mt-1 text-xs tabular-nums text-taupe">
                {selectedWilaya ? formatDZD(selectedWilaya.homeDeliveryFee, locale) : '—'}
              </span>
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-taupe">
            {copy.commune} *
          </label>
          <input
            type="text"
            value={commune}
            onChange={(e) => setCommune(e.target.value)}
            placeholder={copy.communePlaceholder}
            className="w-full border border-sand bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-taupe/55 focus:border-charcoal focus:outline-none"
          />
          {fieldErrors.commune && (
            <p className="mt-1 text-[11px] text-crimson">{fieldErrors.commune}</p>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-taupe">
            {copy.noteOptional}
          </label>
          <input
            type="text"
            value={customerNote}
            onChange={(e) => setCustomerNote(e.target.value)}
            placeholder={copy.notePlaceholder}
            className="w-full border border-sand bg-white px-3.5 py-2 text-sm text-charcoal placeholder:text-taupe/55 focus:border-charcoal focus:outline-none"
          />
        </div>

        {/* Live Order Summary */}
        <div className="border border-sand bg-linen/70 p-4">
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between text-taupe">
              <span>{copy.summaryProduct}</span>
              <span className="text-charcoal tabular-nums">
                {formatDZD(subtotal, locale)}
              </span>
            </div>
            <div className="flex items-center justify-between text-taupe">
              <span>
                {copy.summaryDelivery}
                {selectedWilaya ? ` (${selectedWilaya.code})` : ''}
              </span>
              <span className="text-charcoal tabular-nums">
                {formatDZD(deliveryFee, locale)}
              </span>
            </div>
            <div className="flex items-baseline justify-between border-t border-sand pt-2.5">
              <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-charcoal">
                {copy.summaryTotal}
              </span>
              <span className="font-serif text-2xl font-normal text-charcoal tabular-nums">
                {formatDZD(totalAmount, locale)}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="submit"
            disabled={isPending}
            className="w-full border border-charcoal bg-charcoal px-6 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-white transition-colors hover:bg-charcoal/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? copy.submitting : copy.orderNow}
          </button>

          <a
            href={whatsappDirectUrl}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-center gap-2 border border-charcoal bg-transparent px-6 py-3 text-xs font-medium uppercase tracking-[0.16em] text-charcoal transition-colors hover:bg-linen"
          >
            <MessageCircle className="h-3.5 w-3.5" strokeWidth={1.4} />
            {copy.orderViaWhatsapp}
          </a>
        </div>
      </div>
    </form>
  )
}
