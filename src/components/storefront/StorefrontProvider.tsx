import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { storeApi } from '@/lib/api'
import type { Locale } from '@/lib/i18n'
import { normalizeOrderSource, type OrderSource } from '@/lib/traffic-source'
import type { StoreProduct, StoreSettings, StoreWilaya } from '@/lib/types'

export const DEFAULT_SETTINGS: StoreSettings = {
  id: 1,
  announcement_fr: 'Livraison disponible 58 Wilayas • Paiement à la livraison',
  announcement_ar: 'التوصيل متوفر لـ 58 ولاية • الدفع عند الاستلام',
  announcement_en: 'Delivery available across all 58 Wilayas • Cash on Delivery',
  hero_eyebrow_fr: 'COLLECTION AUTOMNE — HIVER',
  hero_eyebrow_ar: 'تشكيلة الخريف والشتاء',
  hero_eyebrow_en: 'AUTUMN — WINTER EDIT',
  hero_title_fr: "L'Élégance à Chaque Pas",
  hero_title_ar: 'الأناقة في كل خطوة',
  hero_title_en: 'Quiet Elegance in Every Step',
  hero_subtitle_fr:
    'Bottines en cuir lisse, daim velouté et finitions dorées — des silhouettes intemporelles livrées dans les 58 wilayas.',
  hero_subtitle_ar:
    'أحذية نسائية راقية من الجلد والشمواه الفاخر بتفاصيل ذهبية ناعمة — توصيل سريع إلى 58 ولاية.',
  hero_subtitle_en:
    'Sculpted calfskin boots, velvety suede mules, and brushed gold hardware — delivered across all 58 Algerian Wilayas.',
  hero_cta_fr: 'Découvrir la Collection',
  hero_cta_ar: 'اكتشفي التشكيلة',
  hero_cta_en: 'Explore the Collection',
  hero_r2_key: null,
  logo_r2_key: null,
  hero_url: null,
  logo_url: null,
  whatsapp_number: '213550123456',
  instagram_url: 'https://www.instagram.com/alyria.world/',
  email: 'contact@alyria.world',
  meta_pixel_id: null,
}

interface StorefrontContextValue {
  locale: Locale
  setLocale: (next: Locale) => void
  isRtl: boolean
  trafficSource: OrderSource
  products: StoreProduct[]
  wilayas: StoreWilaya[]
  settings: StoreSettings
  loading: boolean
  error: string | null
  refreshBootstrap: () => Promise<void>
}

const StorefrontContext = createContext<StorefrontContextValue | null>(null)

const LOCALE_STORAGE_KEY = 'alyria-locale'
const SOURCE_STORAGE_KEY = 'alyria-traffic-source'

function detectTrafficSourceFromWindow(): OrderSource | null {
  try {
    const params = new URLSearchParams(window.location.search)
    const utmSource = params.get('utm_source')
    if (utmSource && utmSource.trim()) {
      return normalizeOrderSource(utmSource)
    }
    if (params.has('fbclid')) return 'fb'
    const ref = (document.referrer || '').toLowerCase()
    if (ref.includes('instagram.com') || ref.includes('l.instagram.com')) return 'ig'
    if (ref.includes('facebook.com') || ref.includes('fb.com') || ref.includes('m.facebook.com')) {
      return 'fb'
    }
  } catch {
    // Ignore URL/referrer errors
  }
  return null
}

export function StorefrontProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    try {
      const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY)
      if (stored === 'fr' || stored === 'ar' || stored === 'en') return stored
    } catch {
      // Ignore storage access errors
    }
    return 'fr'
  })

  const [trafficSource, setTrafficSource] = useState<OrderSource>('direct')
  const [products, setProducts] = useState<StoreProduct[]>([])
  const [wilayas, setWilayas] = useState<StoreWilaya[]>([])
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await storeApi.bootstrap()
      setProducts(data.products ?? [])
      setWilayas(data.wilayas ?? [])
      if (data.settings) setSettings(data.settings)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement de la boutique.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshBootstrap()
  }, [refreshBootstrap])

  useEffect(() => {
    try {
      const detected = detectTrafficSourceFromWindow()
      if (detected) {
        setTrafficSource(detected)
        window.sessionStorage.setItem(SOURCE_STORAGE_KEY, detected)
      } else {
        const stored = window.sessionStorage.getItem(SOURCE_STORAGE_KEY)
        if (stored) setTrafficSource(normalizeOrderSource(stored))
      }
    } catch {
      // Ignore storage errors
    }
  }, [])

  useEffect(() => {
    const isRtl = locale === 'ar'
    document.documentElement.lang = locale
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr'
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
    } catch {
      // Ignore storage errors
    }
  }, [locale])

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next)
  }, [])

  const value = useMemo<StorefrontContextValue>(
    () => ({
      locale,
      setLocale,
      isRtl: locale === 'ar',
      trafficSource,
      products,
      wilayas,
      settings,
      loading,
      error,
      refreshBootstrap,
    }),
    [locale, setLocale, trafficSource, products, wilayas, settings, loading, error, refreshBootstrap],
  )

  return <StorefrontContext.Provider value={value}>{children}</StorefrontContext.Provider>
}

export function useStorefront() {
  const ctx = useContext(StorefrontContext)
  if (!ctx) throw new Error('useStorefront must be used within StorefrontProvider')
  return ctx
}
