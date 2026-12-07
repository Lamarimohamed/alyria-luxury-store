-- 0001_init.sql
-- ALYRIA — Women's World (Cloudflare D1 / SQLite)
-- Idempotent initial schema (no BLOBs — all media stored in R2)

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role = 'admin'),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_fr TEXT NOT NULL,
  name_ar TEXT NOT NULL DEFAULT '',
  name_en TEXT NOT NULL DEFAULT '',
  description_fr TEXT NOT NULL DEFAULT '',
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK (category IN ('bottines', 'bottes-hautes', 'chelsea', 'sabots-mules')),
  material TEXT NOT NULL DEFAULT 'cuir' CHECK (material IN ('cuir', 'daim', 'cuir-daim')),
  heel_height TEXT,
  price_dzd INTEGER NOT NULL CHECK (price_dzd > 0),
  compare_at_price_dzd INTEGER CHECK (compare_at_price_dzd IS NULL OR compare_at_price_dzd >= 0),
  badge TEXT NOT NULL DEFAULT 'none' CHECK (badge IN ('none', 'nouveau', 'semelle-rouge', 'edition-limitee')),
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  is_featured_hero INTEGER NOT NULL DEFAULT 0 CHECK (is_featured_hero IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS product_images (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  r2_key TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL CHECK (file_size >= 0),
  color_tag TEXT,
  is_cover INTEGER NOT NULL DEFAULT 0 CHECK (is_cover IN (0, 1)),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  color_name_fr TEXT NOT NULL,
  color_name_ar TEXT NOT NULL DEFAULT '',
  color_name_en TEXT NOT NULL DEFAULT '',
  color_hex TEXT NOT NULL DEFAULT '#141414',
  size_eu INTEGER NOT NULL CHECK (size_eu BETWEEN 36 AND 41),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  UNIQUE (product_id, color_name_fr, size_eu)
);

CREATE TABLE IF NOT EXISTS wilayas (
  code TEXT PRIMARY KEY,
  name_fr TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  stop_desk_price_dzd INTEGER NOT NULL CHECK (stop_desk_price_dzd >= 0),
  home_delivery_price_dzd INTEGER NOT NULL CHECK (home_delivery_price_dzd >= 0),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  variant_id TEXT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  product_snapshot_name TEXT NOT NULL,
  color_name TEXT NOT NULL,
  size_eu INTEGER NOT NULL CHECK (size_eu BETWEEN 36 AND 41),
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  wilaya_code TEXT NOT NULL REFERENCES wilayas(code) ON DELETE RESTRICT,
  commune TEXT NOT NULL,
  delivery_type TEXT NOT NULL CHECK (delivery_type IN ('stop_desk', 'home')),
  subtotal_dzd INTEGER NOT NULL CHECK (subtotal_dzd >= 0),
  delivery_fee_dzd INTEGER NOT NULL CHECK (delivery_fee_dzd >= 0),
  total_dzd INTEGER NOT NULL CHECK (total_dzd >= 0),
  status TEXT NOT NULL DEFAULT 'nouvelle' CHECK (status IN ('nouvelle', 'confirmee', 'expediee', 'livree', 'annulee')),
  stock_decremented INTEGER NOT NULL DEFAULT 1 CHECK (stock_decremented IN (0, 1)),
  stock_restored INTEGER NOT NULL DEFAULT 0 CHECK (stock_restored IN (0, 1)),
  source TEXT NOT NULL DEFAULT 'direct' CHECK (source IN ('ig', 'fb', 'direct', 'other')),
  ip_hash TEXT,
  customer_note TEXT,
  admin_notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS store_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  announcement_fr TEXT NOT NULL DEFAULT 'Livraison disponible 58 Wilayas • Paiement à la livraison',
  announcement_ar TEXT NOT NULL DEFAULT 'التوصيل متوفر لـ 58 ولاية • الدفع عند الاستلام',
  announcement_en TEXT NOT NULL DEFAULT 'Delivery available across all 58 Wilayas • Cash on Delivery',
  hero_eyebrow_fr TEXT NOT NULL DEFAULT 'COLLECTION AUTOMNE — HIVER',
  hero_eyebrow_ar TEXT NOT NULL DEFAULT 'تشكيلة الخريف والشتاء',
  hero_eyebrow_en TEXT NOT NULL DEFAULT 'AUTUMN — WINTER EDIT',
  hero_title_fr TEXT NOT NULL DEFAULT 'L''Élégance à Chaque Pas',
  hero_title_ar TEXT NOT NULL DEFAULT 'الأناقة في كل خطوة',
  hero_title_en TEXT NOT NULL DEFAULT 'Quiet Elegance in Every Step',
  hero_subtitle_fr TEXT NOT NULL DEFAULT 'Bottines en cuir lisse, daim velouté et finitions dorées — des silhouettes intemporelles livrées dans les 58 wilayas.',
  hero_subtitle_ar TEXT NOT NULL DEFAULT 'أحذية نسائية راقية من الجلد والشمواه الفاخر بتفاصيل ذهبية ناعمة — توصيل سريع إلى 58 ولاية.',
  hero_subtitle_en TEXT NOT NULL DEFAULT 'Sculpted calfskin boots, velvety suede mules, and brushed gold hardware — delivered across all 58 Algerian Wilayas.',
  hero_cta_fr TEXT NOT NULL DEFAULT 'Découvrir la Collection',
  hero_cta_ar TEXT NOT NULL DEFAULT 'اكتشفي التشكيلة',
  hero_cta_en TEXT NOT NULL DEFAULT 'Explore the Collection',
  hero_r2_key TEXT,
  logo_r2_key TEXT,
  whatsapp_number TEXT NOT NULL DEFAULT '213550123456',
  instagram_url TEXT NOT NULL DEFAULT 'https://www.instagram.com/alyria.world/',
  email TEXT NOT NULL DEFAULT 'contact@alyria.world',
  meta_pixel_id TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
