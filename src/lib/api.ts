import type {
  AdminOrder,
  AdminOverviewKpis,
  AdminUser,
  CreateOrderPayload,
  OrderReceipt,
  OrderStatus,
  ProductImage,
  ProductVariant,
  StoreBootstrapResponse,
  StoreProduct,
  StoreSettings,
  StoreWilaya,
  TrackedOrder,
} from './types'

export class ApiError extends Error {
  status: number
  issues?: Record<string, string[] | undefined>

  constructor(message: string, status: number, issues?: Record<string, string[] | undefined>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.issues = issues
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isFormData = init.body instanceof FormData
  const headers = new Headers(init.headers)
  if (!isFormData && init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  })

  const contentType = res.headers.get('content-type') || ''
  const data = contentType.includes('application/json')
    ? ((await res.json()) as Record<string, unknown>)
    : null

  if (!res.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Erreur serveur (${res.status})`
    const issues =
      data && typeof data.issues === 'object' && data.issues !== null
        ? (data.issues as Record<string, string[] | undefined>)
        : undefined
    throw new ApiError(message, res.status, issues)
  }

  return data as T
}

// ---------------------------------------------------------------------------
// Public Storefront API
// ---------------------------------------------------------------------------
export const storeApi = {
  bootstrap: () => apiFetch<StoreBootstrapResponse>('/api/store/bootstrap'),

  getProduct: (slug: string) =>
    apiFetch<{ product: StoreProduct }>(`/api/products/${encodeURIComponent(slug)}`),

  createOrder: (payload: CreateOrderPayload) =>
    apiFetch<{ ok: true; order: OrderReceipt }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  trackOrder: (order_number: string, customer_phone: string) =>
    apiFetch<{ ok: true; order: TrackedOrder }>('/api/suivi', {
      method: 'POST',
      body: JSON.stringify({ order_number, customer_phone }),
    }),
}

// ---------------------------------------------------------------------------
// Admin Auth API
// ---------------------------------------------------------------------------
export const authApi = {
  me: () => apiFetch<{ authenticated: boolean; admin?: AdminUser }>('/api/auth/me'),

  login: (email: string, password: string) =>
    apiFetch<{ ok: true; admin: AdminUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () =>
    apiFetch<{ ok: true }>('/api/auth/logout', {
      method: 'POST',
    }),
}

// ---------------------------------------------------------------------------
// Protected Admin API (all requests include HttpOnly session cookie)
// ---------------------------------------------------------------------------
export const adminApi = {
  overview: () => apiFetch<{ kpis: AdminOverviewKpis }>('/api/admin/overview'),

  listProducts: () => apiFetch<{ products: StoreProduct[] }>('/api/admin/products'),

  createProduct: (payload: Record<string, unknown>) =>
    apiFetch<{ ok: true; id: string; slug: string }>('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProduct: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ ok: true }>(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteProduct: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  reorderProducts: (order: Array<{ id: string; sort_order: number }>) =>
    apiFetch<{ ok: true }>('/api/admin/products/reorder', {
      method: 'POST',
      body: JSON.stringify({ order }),
    }),

  saveVariants: (
    productId: string,
    variants: Array<{
      id?: string
      color_name_fr: string
      color_name_ar: string
      color_name_en: string
      color_hex: string
      size_eu: number
      stock_quantity: number
    }>,
  ) =>
    apiFetch<{ ok: true; variants: ProductVariant[] }>(
      `/api/admin/products/${encodeURIComponent(productId)}/variants`,
      {
        method: 'PUT',
        body: JSON.stringify({ variants }),
      },
    ),

  uploadProductImage: (
    productId: string,
    file: File,
    options?: { colorTag?: string; isCover?: boolean; displayOrder?: number },
  ) => {
    const fd = new FormData()
    fd.append('file', file)
    if (options?.colorTag) fd.append('color_tag', options.colorTag)
    if (options?.isCover) fd.append('is_cover', '1')
    if (typeof options?.displayOrder === 'number') {
      fd.append('display_order', String(options.displayOrder))
    }
    return apiFetch<{ ok: true; image: ProductImage }>(
      `/api/admin/products/${encodeURIComponent(productId)}/images`,
      { method: 'POST', body: fd },
    )
  },

  setCoverProductImage: (productId: string, imageId: string) =>
    apiFetch<{ ok: true }>(
      `/api/admin/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}/cover`,
      { method: 'PATCH' },
    ),

  deleteProductImage: (productId: string, imageId: string) =>
    apiFetch<{ ok: true }>(
      `/api/admin/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}`,
      { method: 'DELETE' },
    ),

  listOrders: (params?: {
    status?: string
    wilaya_code?: string
    source?: string
    q?: string
    page?: number
    limit?: number
  }) => {
    const sp = new URLSearchParams()
    if (params?.status) sp.set('status', params.status)
    if (params?.wilaya_code) sp.set('wilaya_code', params.wilaya_code)
    if (params?.source) sp.set('source', params.source)
    if (params?.q) sp.set('q', params.q)
    if (params?.page) sp.set('page', String(params.page))
    if (params?.limit) sp.set('limit', String(params.limit))
    const qs = sp.toString()
    return apiFetch<{
      orders: AdminOrder[]
      pagination: { page: number; limit: number; total: number; total_pages: number }
    }>(`/api/admin/orders${qs ? `?${qs}` : ''}`)
  },

  updateOrder: (id: string, payload: { status?: OrderStatus; admin_notes?: string | null }) =>
    apiFetch<{ ok: true; status: OrderStatus; restocked: boolean }>(
      `/api/admin/orders/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    ),

  listWilayas: () => apiFetch<{ wilayas: StoreWilaya[] }>('/api/admin/wilayas'),

  updateWilaya: (
    code: string,
    payload: {
      stop_desk_price_dzd?: number
      home_delivery_price_dzd?: number
      is_active?: boolean
    },
  ) =>
    apiFetch<{ ok: true }>(`/api/admin/wilayas/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getSettings: () => apiFetch<{ settings: StoreSettings | null }>('/api/admin/settings'),

  updateSettings: (payload: Partial<StoreSettings>) =>
    apiFetch<{ ok: true }>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  uploadBrandingMedia: (slot: 'hero' | 'logo', file: File) => {
    const fd = new FormData()
    fd.append('slot', slot)
    fd.append('file', file)
    return apiFetch<{ ok: true; slot: 'hero' | 'logo'; r2_key: string; url: string }>(
      '/api/admin/settings/media',
      { method: 'POST', body: fd },
    )
  },
}
