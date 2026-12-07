-- 0002_indexes.sql
-- Query performance indexes for storefront bootstrap, product pages, rate limiting & admin orders

CREATE INDEX IF NOT EXISTS idx_products_published_cat_sort
  ON products (is_published, category, sort_order);

CREATE INDEX IF NOT EXISTS idx_product_images_product_order
  ON product_images (product_id, display_order);

CREATE INDEX IF NOT EXISTS idx_product_variants_product
  ON product_variants (product_id);

CREATE INDEX IF NOT EXISTS idx_orders_status_created_wilaya
  ON orders (status, created_at, wilaya_code);

CREATE INDEX IF NOT EXISTS idx_orders_phone_created
  ON orders (customer_phone, created_at);

CREATE INDEX IF NOT EXISTS idx_orders_ip_created
  ON orders (ip_hash, created_at);
