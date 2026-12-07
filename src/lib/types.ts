import type { OrderSource } from './traffic-source'

export type ProductCategory = 'bottines' | 'bottes-hautes' | 'chelsea' | 'sabots-mules'
export type ProductMaterial = 'cuir' | 'daim' | 'cuir-daim'
export type ProductBadge = 'none' | 'nouveau' | 'semelle-rouge' | 'edition-limitee'
export type DeliveryType = 'stop_desk' | 'home'
export type OrderStatus = 'nouvelle' | 'confirmee' | 'expediee' | 'livree' | 'annulee'

export const EU_SIZES = [36, 37, 38, 39, 40, 41] as const

export interface ProductImage {
  id: string
  product_id: string
  r2_key: string
  url: string
  file_name: string
  mime_type: string
  file_size: number
  color_tag: string | null
  is_cover: number | boolean
  display_order: number
}

export interface ProductVariant {
  id: string
  product_id: string
  color_name_fr: string
  color_name_ar: string
  color_name_en: string
  color_hex: string
  size_eu: number
  stock_quantity: number
}

export interface StoreProduct {
  id: string
  slug: string
  name_fr: string
  name_ar: string
  name_en: string
  description_fr: string
  description_ar: string
  description_en: string
  category: ProductCategory
  material: ProductMaterial
  heel_height: string | null
  price_dzd: number
  compare_at_price_dzd: number | null
  badge: ProductBadge
  is_published: boolean
  is_featured_hero: boolean
  sort_order: number
  total_stock?: number
  images: ProductImage[]
  variants: ProductVariant[]
}

export interface StoreWilaya {
  code: string
  name_fr: string
  name_ar: string
  stop_desk_price_dzd: number
  home_delivery_price_dzd: number
  is_active: number | boolean
}

export interface StoreSettings {
  id: number
  announcement_fr: string
  announcement_ar: string
  announcement_en: string
  hero_eyebrow_fr: string
  hero_eyebrow_ar: string
  hero_eyebrow_en: string
  hero_title_fr: string
  hero_title_ar: string
  hero_title_en: string
  hero_subtitle_fr: string
  hero_subtitle_ar: string
  hero_subtitle_en: string
  hero_cta_fr: string
  hero_cta_ar: string
  hero_cta_en: string
  hero_r2_key: string | null
  logo_r2_key: string | null
  hero_url: string | null
  logo_url: string | null
  whatsapp_number: string
  instagram_url: string
  email: string
  meta_pixel_id: string | null
}

export interface StoreBootstrapResponse {
  products: StoreProduct[]
  wilayas: StoreWilaya[]
  settings: StoreSettings | null
}

export interface CreateOrderPayload {
  product_id: string
  variant_id: string
  quantity: number
  customer_name: string
  customer_phone: string
  wilaya_code: string
  commune: string
  delivery_type: DeliveryType
  customer_note?: string
  utm_source?: OrderSource
  website?: string
  form_loaded_at: number
}

export interface OrderReceipt {
  id: string
  order_number: string
  product_snapshot_name: string
  color_name: string
  size_eu: number
  quantity: number
  customer_name: string
  customer_phone: string
  wilaya_code: string
  wilaya_label: string
  commune: string
  delivery_type: DeliveryType
  subtotal_dzd: number
  delivery_fee_dzd: number
  total_dzd: number
  status: OrderStatus
  source: OrderSource
}

export interface TrackedOrder {
  order_number: string
  status: OrderStatus
  product_snapshot_name: string
  color_name: string
  size_eu: number
  quantity: number
  wilaya_code: string
  wilaya_name_fr: string | null
  wilaya_name_ar: string | null
  delivery_type: DeliveryType
  subtotal_dzd: number
  delivery_fee_dzd: number
  total_dzd: number
  created_at: string
}

export interface AdminUser {
  id: string
  email: string
  role: 'admin'
}

export interface AdminOrder {
  id: string
  order_number: string
  product_id: string
  variant_id: string
  product_snapshot_name: string
  color_name: string
  size_eu: number
  quantity: number
  customer_name: string
  customer_phone: string
  wilaya_code: string
  wilaya_name_fr?: string | null
  wilaya_name_ar?: string | null
  commune: string
  delivery_type: DeliveryType
  subtotal_dzd: number
  delivery_fee_dzd: number
  total_dzd: number
  status: OrderStatus
  stock_decremented: number
  stock_restored: number
  source: OrderSource
  customer_note: string | null
  admin_notes: string | null
  created_at: string
}

export interface AdminOverviewKpis {
  total_orders: number
  active_revenue_dzd: number
  delivered_revenue_dzd: number
  new_orders: number
  orders_by_status: Record<string, { count: number; revenue_dzd: number }>
  orders_by_source: Record<string, number>
  total_products: number
  published_products: number
  low_stock_variants: number
}
