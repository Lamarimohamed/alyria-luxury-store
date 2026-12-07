'use client'

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void
  }
}

export function isValidMetaPixelId(pixelId: string | null | undefined): pixelId is string {
  return typeof pixelId === 'string' && /^\d{5,20}$/.test(pixelId.trim())
}

function callFbq(eventName: string, payload?: Record<string, unknown>, options?: Record<string, unknown>) {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return
  try {
    if (options) {
      window.fbq('track', eventName, payload ?? {}, options)
    } else if (payload) {
      window.fbq('track', eventName, payload)
    } else {
      window.fbq('track', eventName)
    }
  } catch {
    // Never break storefront interactions if tracking is blocked
  }
}

export function trackMetaPageView() {
  callFbq('PageView')
}

export function trackMetaViewContent(params: {
  id: string
  name: string
  category: string
  price: number
}) {
  callFbq('ViewContent', {
    content_ids: [params.id],
    content_name: params.name,
    content_category: params.category,
    content_type: 'product',
    value: Math.round(params.price),
    currency: 'DZD',
  })
}

export function trackMetaPurchase(params: {
  orderRef: string
  totalAmount: number
  contentIds: string[]
  contentName: string
  numItems: number
}) {
  callFbq(
    'Purchase',
    {
      content_ids: params.contentIds,
      content_name: params.contentName,
      content_type: 'product',
      num_items: params.numItems,
      value: Math.round(params.totalAmount),
      currency: 'DZD',
    },
    { eventID: params.orderRef },
  )
}
