'use client'

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { Locale } from '@/lib/i18n'
import { normalizeOrderSource, type OrderSource } from '@/lib/traffic-source'

export interface BagItem {
  key: string
  productId: string
  slug: string
  name: string
  nameAr: string
  nameEn: string
  imageUrl: string
  imageAlt: string
  color: string
  colorHex: string
  size: string
  price: number
  quantity: number
}

interface StorefrontContextValue {
  locale: Locale
  setLocale: (next: Locale) => void
  isRtl: boolean
  trafficSource: OrderSource
  bagItems: BagItem[]
  bagCount: number
  bagSubtotal: number
  bagOpen: boolean
  setBagOpen: (open: boolean) => void
  addToBag: (item: Omit<BagItem, 'key'>) => void
  updateBagQuantity: (key: string, quantity: number) => void
  removeFromBag: (key: string) => void
  clearBag: () => void
}

const StorefrontContext = createContext<StorefrontContextValue | null>(null)

const LOCALE_STORAGE_KEY = 'alyria-locale'
const BAG_STORAGE_KEY = 'alyria-bag-v1'
const SOURCE_STORAGE_KEY = 'alyria-traffic-source'

function detectTrafficSourceFromWindow(): OrderSource | null {
  try {
    const params = new URLSearchParams(window.location.search)
    const utmSource = params.get('utm_source')
    if (utmSource && utmSource.trim()) {
      return normalizeOrderSource(utmSource)
    }
    if (params.has('fbclid')) {
      return 'fb'
    }
    const ref = (document.referrer || '').toLowerCase()
    if (ref.includes('instagram.com') || ref.includes('l.instagram.com')) return 'ig'
    if (ref.includes('facebook.com') || ref.includes('fb.com') || ref.includes('m.facebook.com')) {
      return 'fb'
    }
  } catch {
    // Ignore URL/referrer read errors
  }
  return null
}

export function StorefrontProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('fr')
  const [trafficSource, setTrafficSource] = useState<OrderSource>('direct')
  const [bagItems, setBagItems] = useState<BagItem[]>([])
  const [bagOpen, setBagOpen] = useState(false)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    try {
      const storedLocale = window.localStorage.getItem(LOCALE_STORAGE_KEY)
      if (storedLocale === 'fr' || storedLocale === 'ar' || storedLocale === 'en') {
        setLocaleState(storedLocale)
      }
      const storedBag = window.localStorage.getItem(BAG_STORAGE_KEY)
      if (storedBag) {
        const parsed = JSON.parse(storedBag)
        if (Array.isArray(parsed)) {
          setBagItems(parsed)
        }
      }
      const detectedSource = detectTrafficSourceFromWindow()
      if (detectedSource) {
        setTrafficSource(detectedSource)
        window.sessionStorage.setItem(SOURCE_STORAGE_KEY, detectedSource)
      } else {
        const storedSource = window.sessionStorage.getItem(SOURCE_STORAGE_KEY)
        if (storedSource) {
          setTrafficSource(normalizeOrderSource(storedSource))
        }
      }
    } catch {
      // Ignore storage access errors
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    const isRtl = locale === 'ar'
    document.documentElement.lang = locale
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr'
    if (hydrated) {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, locale)
      } catch {
        // Ignore storage write errors
      }
    }
  }, [locale, hydrated])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bagItems))
    } catch {
      // Ignore storage write errors
    }
  }, [bagItems, hydrated])

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next)
  }, [])

  const addToBag = useCallback((incoming: Omit<BagItem, 'key'>) => {
    const key = `${incoming.productId}::${incoming.color}::${incoming.size}`
    setBagItems((prev) => {
      const existing = prev.find((item) => item.key === key)
      if (existing) {
        return prev.map((item) =>
          item.key === key
            ? { ...item, quantity: Math.min(10, item.quantity + incoming.quantity) }
            : item,
        )
      }
      return [...prev, { ...incoming, key }]
    })
  }, [])

  const updateBagQuantity = useCallback((key: string, quantity: number) => {
    if (quantity <= 0) {
      setBagItems((prev) => prev.filter((item) => item.key !== key))
      return
    }
    setBagItems((prev) =>
      prev.map((item) =>
        item.key === key ? { ...item, quantity: Math.min(10, quantity) } : item,
      ),
    )
  }, [])

  const removeFromBag = useCallback((key: string) => {
    setBagItems((prev) => prev.filter((item) => item.key !== key))
  }, [])

  const clearBag = useCallback(() => {
    setBagItems([])
  }, [])

  const bagCount = useMemo(
    () => bagItems.reduce((sum, item) => sum + item.quantity, 0),
    [bagItems],
  )

  const bagSubtotal = useMemo(
    () => bagItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [bagItems],
  )

  const value = useMemo<StorefrontContextValue>(
    () => ({
      locale,
      setLocale,
      isRtl: locale === 'ar',
      trafficSource,
      bagItems,
      bagCount,
      bagSubtotal,
      bagOpen,
      setBagOpen,
      addToBag,
      updateBagQuantity,
      removeFromBag,
      clearBag,
    }),
    [
      locale,
      setLocale,
      trafficSource,
      bagItems,
      bagCount,
      bagSubtotal,
      bagOpen,
      addToBag,
      updateBagQuantity,
      removeFromBag,
      clearBag,
    ],
  )

  return <StorefrontContext.Provider value={value}>{children}</StorefrontContext.Provider>
}

export function useStorefront() {
  const ctx = useContext(StorefrontContext)
  if (!ctx) {
    throw new Error('useStorefront must be used within StorefrontProvider')
  }
  return ctx
}
