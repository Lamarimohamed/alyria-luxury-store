import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Building2, Check, MessageCircle, Search, Truck } from 'lucide-react'
import { ApiError, storeApi } from '@/lib/api'
import {
  buildProductWhatsAppUrl,
  formatDZD,
  isValidAlgerianMobile,
  toWhatsAppInternational,
} from '@/lib/format'
import { UI_COPY } from '@/lib/i18n'
import { trackMetaPurchase } from '@/lib/meta-pixel'
import type { DeliveryType, OrderReceipt, StoreWilaya } from '@/lib/types'
import { useStorefront } from './StorefrontProvider'

interface CodOrderFormProps {
  productId: string
  productName: string
  unitPrice: number
  variantId: string | null
  colorName: string
  sizeEu: number | null
  quantity: number
  wilayas: StoreWilaya[]
  whatsappNumber: string
  selectionError?: string | null
  onOrderConfirmed?: (order: OrderReceipt) => void
  onContinue?: () => void
}

export function CodOrderForm({
  productId,
  productName,
  unitPrice,
  variantId,
  colorName,
  sizeEu,
  quantity,
  wilayas,
  whatsappNumber,
  selectionError,
  onOrderConfirmed,
  onContinue,
}: CodOrderFormProps) {
  const { locale, trafficSource, refreshBootstrap } = useStorefront()
  const copy = UI_COPY[locale]
  const formLoadedAtRef = useRef<number>(0)

  useEffect(() => {
    formLoadedAtRef.current = Date.now()
  }, [])

  const defaultWilayaCode = useMemo(() => {
    const alger = wilayas.find((w) => w.code === '16')
    return alger?.code ?? wilayas[0]?.code ?? ''
  }, [wilayas])

  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [wilayaCode, setWilayaCode] = useState(defaultWilayaCode)
  const [wilayaQuery, setWilayaQuery] = useState('')
  const [wilayaDropdownOpen, setWilayaDropdownOpen] = useState(false)
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('home')
  const [commune, setCommune] = useState('')
  const [customerNote, setCustomerNote] = useState('')
  const [honeypotWebsite, setHoneypotWebsite] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmedOrder, setConfirmedOrder] = useState<OrderReceipt | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!wilayaCode && defaultWilayaCode) {
      setWilayaCode(defaultWilayaCode)
    }
  }, [defaultWilayaCode, wilayaCode])

  const selectedWilaya = useMemo(
    () => wilayas.find((w) => w.code === wilayaCode) ?? null,
    [wilayas, wilayaCode],
  )

  const filteredWilayas = useMemo(() => {
    const q = wilayaQuery.trim().toLowerCase()
    if (!q) return wilayas
    return wilayas.filter(
      (w) =>
        w.code.includes(q) ||
        w.name_fr.toLowerCase().includes(q) ||
        w.name_ar.toLowerCase().includes(q),
    )
  }, [wilayas, wilayaQuery])

  const subtotal = unitPrice * quantity
  const deliveryFee = selectedWilaya
    ? deliveryType === 'stop_desk'
      ? selectedWilaya.stop_desk_price_dzd
      : selectedWilaya.home_delivery_price_dzd
    : 0
  const totalAmount = subtotal + deliveryFee

  const whatsappDirectUrl = useMemo(
    () =>
      buildProductWhatsAppUrl({
        whatsappNumber,
        productName,
        color: colorName || 'Noir',
        size: sizeEu ? String(sizeEu) : 'À préciser',
        price: unitPrice,
        quantity,
        wilaya: selectedWilaya ? `${selectedWilaya.code} - ${selectedWilaya.name_fr}` : undefined,
        deliveryType: deliveryType === 'stop_desk' ? 'stop-desk' : 'domicile',
      }),
    [whatsappNumber, productName, colorName, sizeEu, unitPrice, quantity, selectedWilaya, deliveryType],
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setFormError(null)

    if (selectionError || !variantId || !sizeEu) {
      setFormError(selectionError || copy.selectSizeFirst)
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
    if (!wilayaCode) {
      nextErrors.wilayaCode =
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
    setSubmitting(true)

    try {
      const res = await storeApi.createOrder({
        product_id: productId,
        variant_id: variantId,
        quantity,
        customer_name: customerName.trim(),
        customer_phone: phone.trim(),
        wilaya_code: wilayaCode,
        commune: commune.trim(),
        delivery_type: deliveryType,
        customer_note: customerNote.trim() || undefined,
        utm_source: trafficSource,
        website: honeypotWebsite,
        form_loaded_at: formLoadedAtRef.current,
      })

      trackMetaPurchase({
        orderRef: res.order.order_number,
        totalAmount: res.order.total_dzd,
        contentIds: [productId],
        contentName: `${res.order.product_snapshot_name} (${res.order.color_name}, T.${res.order.size_eu})`,
        numItems: res.order.quantity,
      })

      setConfirmedOrder(res.order)
      onOrderConfirmed?.(res.order)
      void refreshBootstrap()
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : 'Impossible d’enregistrer votre commande pour le moment.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (confirmedOrder) {
    const waReceiptUrl = `https://wa.me/${toWhatsAppInternational(
      whatsappNumber,
    )}?text=${encodeURIComponent(
      [
        `Bonjour ALYRIA, je viens de passer la commande ${confirmedOrder.order_number}.`,
        `Modèle : ${confirmedOrder.product_snapshot_name} (${confirmedOrder.color_name}, T.${confirmedOrder.size_eu}, ×${confirmedOrder.quantity})`,
        `Wilaya : ${confirmedOrder.wilaya_label} (${
          confirmedOrder.delivery_type === 'stop_desk' ? 'Stop Desk' : 'À Domicile'
        })`,
        `Total COD : ${formatDZD(confirmedOrder.total_dzd, 'fr')}`,
      ].join('\n'),
    )}`

    return (
      <div className="border border-sand bg-linen/70 p-6 sm:p-7">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center border border-gold bg-ivory text-gold">
            <Check className="h-4 w-4" strokeWidth={1.5} />
          </span>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-gold">ALYRIA</p>
            <h3 className="font-serif text-2xl font-normal text-charcoal">
              {copy.orderConfirmedTitle}
            </h3>
          </div>
        </div>

        <p className="mb-5 text-sm leading-relaxed text-taupe">{copy.orderConfirmedSubtitle}</p>

        <div className="mb-5 border border-sand bg-ivory p-4 text-sm">
          <div className="flex items-center justify-between border-b border-sand pb-3">
            <span className="text-[11px] uppercase tracking-[0.14em] text-taupe">
              {copy.orderRefLabel}
            </span>
            <span className="font-semibold tracking-[0.06em] text-charcoal tabular-nums">
              {confirmedOrder.order_number}
            </span>
          </div>
          <div className="mt-3 space-y-1.5 text-xs text-taupe">
            <div className="flex justify-between gap-4">
              <span>{copy.fullName}</span>
              <span className="text-charcoal">{confirmedOrder.customer_name}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span>{copy.phone}</span>
              <span className="text-charcoal tabular-nums">{confirmedOrder.customer_phone}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span>{copy.wilaya}</span>
              <span className="text-charcoal">{confirmedOrder.wilaya_label}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span>{copy.summaryProduct}</span>
              <span className="text-end text-charcoal">
                {confirmedOrder.product_snapshot_name} ({confirmedOrder.color_name}, EU{' '}
                {confirmedOrder.size_eu}
                {confirmedOrder.quantity > 1 ? ` ×${confirmedOrder.quantity}` : ''})
              </span>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-sand pt-3">
            <span className="text-xs uppercase tracking-[0.12em] text-charcoal">
              {copy.summaryTotal}
            </span>
            <span className="font-serif text-xl text-charcoal tabular-nums">
              {formatDZD(confirmedOrder.total_dzd, locale)}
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
        {/* Hidden honeypot field — traps bots without adding CAPTCHA friction */}
        <div aria-hidden="true" className="sr-only">
          <label htmlFor="alyria-website-hp">Website</label>
          <input
            id="alyria-website-hp"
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

        {/* Searchable 58-Wilaya Dropdown */}
        <div className="relative">
          <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-taupe">
            {copy.wilaya} *
          </label>
          <button
            type="button"
            onClick={() => setWilayaDropdownOpen((o) => !o)}
            className="flex w-full items-center justify-between border border-sand bg-white px-3.5 py-2.5 text-start text-sm text-charcoal focus:border-charcoal focus:outline-none"
          >
            <span>
              {selectedWilaya
                ? locale === 'ar'
                  ? `${selectedWilaya.code} - ${selectedWilaya.name_ar}`
                  : `${selectedWilaya.code} - ${selectedWilaya.name_fr}`
                : copy.selectWilaya}
            </span>
            <Search className="h-3.5 w-3.5 text-taupe" strokeWidth={1.4} />
          </button>

          {wilayaDropdownOpen && (
            <div className="absolute z-30 mt-1 w-full border border-charcoal bg-white shadow-sm">
              <div className="border-b border-sand p-2">
                <input
                  type="text"
                  value={wilayaQuery}
                  onChange={(e) => setWilayaQuery(e.target.value)}
                  placeholder={locale === 'ar' ? 'ابحثي برقم أو اسم الولاية...' : 'Rechercher une wilaya (ex: 16, Alger, Oran)...'}
                  autoFocus
                  className="w-full border border-sand bg-ivory px-3 py-1.5 text-xs text-charcoal focus:border-charcoal focus:outline-none"
                />
              </div>
              <ul className="max-h-52 overflow-y-auto divide-y divide-sand/50">
                {filteredWilayas.map((w) => {
                  const active = w.code === wilayaCode
                  return (
                    <li key={w.code}>
                      <button
                        type="button"
                        onClick={() => {
                          setWilayaCode(w.code)
                          setWilayaDropdownOpen(false)
                          setWilayaQuery('')
                        }}
                        className={`flex w-full items-center justify-between px-3.5 py-2 text-start text-xs transition-colors ${
                          active ? 'bg-charcoal text-ivory' : 'text-charcoal hover:bg-linen'
                        }`}
                      >
                        <span>
                          {locale === 'ar' ? `${w.code} - ${w.name_ar}` : `${w.code} - ${w.name_fr}`}
                        </span>
                        <span className={`tabular-nums ${active ? 'text-ivory/80' : 'text-taupe'}`}>
                          {formatDZD(w.home_delivery_price_dzd, locale)}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
          {fieldErrors.wilayaCode && (
            <p className="mt-1 text-[11px] text-crimson">{fieldErrors.wilayaCode}</p>
          )}
        </div>

        <div>
          <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-taupe">
            {copy.deliveryType} *
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setDeliveryType('stop_desk')}
              className={`flex flex-col items-start border px-3.5 py-3 text-start transition-colors ${
                deliveryType === 'stop_desk'
                  ? 'border-charcoal bg-linen text-charcoal'
                  : 'border-sand bg-white text-taupe hover:border-taupe'
              }`}
            >
              <span className="flex items-center gap-1.5 text-xs font-medium text-charcoal">
                <Building2 className="h-3.5 w-3.5" strokeWidth={1.3} />
                {copy.stopDesk}
              </span>
              <span className="mt-1 text-xs tabular-nums text-taupe">
                {selectedWilaya ? formatDZD(selectedWilaya.stop_desk_price_dzd, locale) : '—'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDeliveryType('home')}
              className={`flex flex-col items-start border px-3.5 py-3 text-start transition-colors ${
                deliveryType === 'home'
                  ? 'border-charcoal bg-linen text-charcoal'
                  : 'border-sand bg-white text-taupe hover:border-taupe'
              }`}
            >
              <span className="flex items-center gap-1.5 text-xs font-medium text-charcoal">
                <Truck className="h-3.5 w-3.5" strokeWidth={1.3} />
                {copy.homeDelivery}
              </span>
              <span className="mt-1 text-xs tabular-nums text-taupe">
                {selectedWilaya ? formatDZD(selectedWilaya.home_delivery_price_dzd, locale) : '—'}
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
            className="w-full border border-sand bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-taupe/55 focus:border-charcoal focus:outline-none"
          />
        </div>

        {/* Live Order Summary */}
        <div className="border border-sand bg-linen/70 p-4">
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between text-taupe">
              <span>{copy.summaryProduct}</span>
              <span className="text-charcoal tabular-nums">{formatDZD(subtotal, locale)}</span>
            </div>
            <div className="flex items-center justify-between text-taupe">
              <span>
                {copy.summaryDelivery}
                {selectedWilaya ? ` (${selectedWilaya.code})` : ''}
              </span>
              <span className="text-charcoal tabular-nums">{formatDZD(deliveryFee, locale)}</span>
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
            disabled={submitting}
            className="w-full border border-charcoal bg-charcoal px-6 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-white transition-colors hover:bg-charcoal/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? copy.submitting : copy.orderNow}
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
