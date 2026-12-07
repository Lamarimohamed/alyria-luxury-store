import React, { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Star, Trash2, Upload, X } from 'lucide-react'
import { adminApi, ApiError } from '@/lib/api'
import { formatDZD } from '@/lib/format'
import { compressImageForUpload } from '@/lib/image-compress'
import {
  EU_SIZES,
  type ProductBadge,
  type ProductCategory,
  type ProductMaterial,
  type StoreProduct,
} from '@/lib/types'

interface ColorMatrixRow {
  color_name_fr: string
  color_name_ar: string
  color_name_en: string
  color_hex: string
  stocks: Record<number, number>
}

interface ProductFormState {
  id: string | null
  name_fr: string
  name_ar: string
  name_en: string
  slug: string
  description_fr: string
  description_ar: string
  description_en: string
  category: ProductCategory
  material: ProductMaterial
  heel_height: string
  price_dzd: number
  compare_at_price_dzd: string
  badge: ProductBadge
  is_published: boolean
  is_featured_hero: boolean
}

const EMPTY_FORM: ProductFormState = {
  id: null,
  name_fr: '',
  name_ar: '',
  name_en: '',
  slug: '',
  description_fr: '',
  description_ar: '',
  description_en: '',
  category: 'bottines',
  material: 'cuir',
  heel_height: '6 cm',
  price_dzd: 11900,
  compare_at_price_dzd: '',
  badge: 'none',
  is_published: false,
  is_featured_hero: false,
}

function defaultStockRow(nameFr = 'Noir', hex = '#141414'): ColorMatrixRow {
  const stocks: Record<number, number> = {}
  for (const sz of EU_SIZES) stocks[sz] = 5
  return { color_name_fr: nameFr, color_name_ar: '', color_name_en: '', color_hex: hex, stocks }
}

function productToMatrix(product: StoreProduct): ColorMatrixRow[] {
  const map = new Map<string, ColorMatrixRow>()
  for (const v of product.variants) {
    let row = map.get(v.color_name_fr)
    if (!row) {
      const stocks: Record<number, number> = {}
      for (const sz of EU_SIZES) stocks[sz] = 0
      row = {
        color_name_fr: v.color_name_fr,
        color_name_ar: v.color_name_ar || '',
        color_name_en: v.color_name_en || '',
        color_hex: v.color_hex || '#141414',
        stocks,
      }
      map.set(v.color_name_fr, row)
    }
    row.stocks[v.size_eu] = v.stock_quantity
  }
  return map.size > 0 ? Array.from(map.values()) : [defaultStockRow()]
}

export function AdminProductsPage() {
  const [products, setProducts] = useState<StoreProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<StoreProduct | null>(null)
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM)
  const [matrix, setMatrix] = useState<ColorMatrixRow[]>([defaultStockRow()])
  const [saving, setSaving] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 3500)
  }

  const loadProducts = async () => {
    try {
      const res = await adminApi.listProducts()
      setProducts(res.products)
      if (editingProduct) {
        const refreshed = res.products.find((p) => p.id === editingProduct.id) ?? null
        setEditingProduct(refreshed)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadProducts()
  }, [])

  const openCreate = () => {
    setEditingProduct(null)
    setForm(EMPTY_FORM)
    setMatrix([defaultStockRow()])
    setDrawerOpen(true)
  }

  const openEdit = (p: StoreProduct) => {
    setEditingProduct(p)
    setForm({
      id: p.id,
      name_fr: p.name_fr,
      name_ar: p.name_ar,
      name_en: p.name_en,
      slug: p.slug,
      description_fr: p.description_fr,
      description_ar: p.description_ar,
      description_en: p.description_en,
      category: p.category,
      material: p.material,
      heel_height: p.heel_height ?? '',
      price_dzd: p.price_dzd,
      compare_at_price_dzd: p.compare_at_price_dzd ? String(p.compare_at_price_dzd) : '',
      badge: p.badge,
      is_published: p.is_published,
      is_featured_hero: p.is_featured_hero,
    })
    setMatrix(productToMatrix(p))
    setDrawerOpen(true)
  }

  const togglePublish = async (p: StoreProduct) => {
    try {
      await adminApi.updateProduct(p.id, { is_published: !p.is_published })
      showToast(!p.is_published ? 'Produit publié.' : 'Produit repassé en brouillon.')
      await loadProducts()
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Erreur de mise à jour.')
    }
  }

  const moveProduct = async (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= products.length) return
    const next = [...products]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    setProducts(next)
    await adminApi.reorderProducts(next.map((p, idx) => ({ id: p.id, sort_order: idx + 1 })))
    showToast('Ordre mis à jour.')
  }

  const handleDeleteProduct = async (p: StoreProduct) => {
    if (!window.confirm(`Supprimer « ${p.name_fr} » ?`)) return
    try {
      await adminApi.deleteProduct(p.id)
      showToast('Produit supprimé.')
      await loadProducts()
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Suppression impossible.')
    }
  }

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)

    const variantsPayload = matrix.flatMap((row) =>
      EU_SIZES.map((sz) => ({
        color_name_fr: row.color_name_fr.trim() || 'Noir',
        color_name_ar: row.color_name_ar.trim(),
        color_name_en: row.color_name_en.trim(),
        color_hex: /^#[0-9A-Fa-f]{6}$/.test(row.color_hex) ? row.color_hex : '#141414',
        size_eu: sz,
        stock_quantity: Math.max(0, Math.floor(Number(row.stocks[sz] ?? 0))),
      })),
    )

    const basePayload = {
      name_fr: form.name_fr.trim(),
      name_ar: form.name_ar.trim(),
      name_en: form.name_en.trim(),
      slug: form.slug.trim() || undefined,
      description_fr: form.description_fr.trim(),
      description_ar: form.description_ar.trim(),
      description_en: form.description_en.trim(),
      category: form.category,
      material: form.material,
      heel_height: form.heel_height.trim() || null,
      price_dzd: Number(form.price_dzd),
      compare_at_price_dzd: form.compare_at_price_dzd ? Number(form.compare_at_price_dzd) : null,
      badge: form.badge,
      is_published: form.is_published,
      is_featured_hero: form.is_featured_hero,
    }

    try {
      if (form.id) {
        await adminApi.updateProduct(form.id, basePayload)
        await adminApi.saveVariants(form.id, variantsPayload)
        showToast('Produit et stock enregistrés.')
      } else {
        const created = await adminApi.createProduct({
          ...basePayload,
          sort_order: products.length + 1,
          variants: variantsPayload,
        })
        showToast('Produit créé. Vous pouvez maintenant ajouter des photos.')
        const listRes = await adminApi.listProducts()
        setProducts(listRes.products)
        const fresh = listRes.products.find((p) => p.id === created.id) ?? null
        if (fresh) openEdit(fresh)
        setSaving(false)
        return
      }
      await loadProducts()
      setDrawerOpen(false)
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Erreur lors de la sauvegarde.')
    } finally {
      setSaving(false)
    }
  }

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || !editingProduct) return
    setUploadingImage(true)
    try {
      for (let i = 0; i < files.length; i++) {
        const rawFile = files[i]
        const compressed = await compressImageForUpload(rawFile, { maxWidth: 1400, quality: 0.84 })
        const isFirst = editingProduct.images.length === 0 && i === 0
        await adminApi.uploadProductImage(editingProduct.id, compressed, {
          isCover: isFirst,
          displayOrder: editingProduct.images.length + i,
        })
      }
      showToast('Photo(s) compressée(s) et téléversée(s) sur R2.')
      await loadProducts()
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Échec du téléversement image.')
    } finally {
      setUploadingImage(false)
    }
  }

  const handleSetCoverImage = async (imageId: string) => {
    if (!editingProduct) return
    await adminApi.setCoverProductImage(editingProduct.id, imageId)
    showToast('Photo de couverture mise à jour.')
    await loadProducts()
  }

  const handleDeleteImage = async (imageId: string) => {
    if (!editingProduct) return
    await adminApi.deleteProductImage(editingProduct.id, imageId)
    showToast('Photo supprimée.')
    await loadProducts()
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sand pb-5">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-gold">CATALOGUE</p>
          <h1 className="mt-1 font-serif text-3xl font-light text-charcoal">Produits &amp; Stock</h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 border border-charcoal bg-charcoal px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-ivory hover:bg-charcoal/90"
        >
          <Plus className="h-3.5 w-3.5" />
          Nouveau Modèle
        </button>
      </div>

      {toast && (
        <div className="mt-4 border border-gold bg-linen px-4 py-2.5 text-xs text-charcoal">
          {toast}
        </div>
      )}

      {loading ? (
        <div className="mt-6 h-48 animate-pulse border border-sand bg-linen/50" />
      ) : (
        <div className="mt-6 overflow-x-auto border border-sand bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sand bg-linen/50 text-[10px] uppercase tracking-[0.16em] text-taupe">
              <tr>
                <th className="px-4 py-3 font-medium">Ordre</th>
                <th className="px-4 py-3 font-medium">Modèle</th>
                <th className="px-4 py-3 font-medium">Catégorie</th>
                <th className="px-4 py-3 font-medium">Prix</th>
                <th className="px-4 py-3 font-medium">Stock Total</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand">
              {products.map((p, idx) => {
                const totalStock = p.variants.reduce((s, v) => s + v.stock_quantity, 0)
                const thumb = p.images[0]?.url
                return (
                  <tr key={p.id} className="hover:bg-ivory/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveProduct(idx, -1)}
                          disabled={idx === 0}
                          className="border border-sand p-1 text-taupe hover:border-charcoal hover:text-charcoal disabled:opacity-30"
                          aria-label="Monter"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveProduct(idx, 1)}
                          disabled={idx === products.length - 1}
                          className="border border-sand p-1 text-taupe hover:border-charcoal hover:text-charcoal disabled:opacity-30"
                          aria-label="Descendre"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-9 shrink-0 overflow-hidden border border-sand bg-linen">
                          {thumb && <img src={thumb} alt={p.name_fr} className="h-full w-full object-cover" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 font-medium text-charcoal">
                            <span>{p.name_fr}</span>
                            {p.is_featured_hero && <Star className="h-3 w-3 fill-gold text-gold" />}
                          </div>
                          <div className="text-[11px] text-taupe">{p.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-taupe">{p.category}</td>
                    <td className="px-4 py-3 font-medium tabular-nums">
                      {formatDZD(p.price_dzd, 'fr')}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <span className={totalStock <= 3 ? 'font-medium text-crimson' : 'text-charcoal'}>
                        {totalStock} paires
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => togglePublish(p)}
                        className={`border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] ${
                          p.is_published
                            ? 'border-charcoal bg-charcoal text-ivory'
                            : 'border-sand bg-ivory text-taupe hover:border-charcoal'
                        }`}
                      >
                        {p.is_published ? 'Publié' : 'Brouillon'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="border border-sand bg-ivory px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-charcoal hover:border-charcoal"
                        >
                          Modifier
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p)}
                          className="border border-sand p-1.5 text-taupe hover:border-crimson hover:text-crimson"
                          aria-label="Supprimer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Edit Product Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-charcoal/50">
          <div className="flex h-full w-full max-w-3xl flex-col border-s border-sand bg-ivory">
            <div className="flex items-center justify-between border-b border-sand px-6 py-4">
              <h2 className="font-serif text-2xl font-light text-charcoal">
                {form.id ? `Modifier : ${form.name_fr}` : 'Nouveau Modèle ALYRIA'}
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex h-9 w-9 items-center justify-center border border-sand bg-white text-charcoal hover:border-charcoal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
              {/* R2 Media Gallery (available once product exists) */}
              <div className="border border-sand bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-charcoal">
                    Photos Studio R2 (3:4 portrait, compression auto WebP 1400px)
                  </p>
                  {editingProduct && (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 border border-charcoal bg-charcoal px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-ivory">
                      <Upload className="h-3 w-3" />
                      {uploadingImage ? 'Compression…' : 'Ajouter Photos'}
                      <input
                        type="file"
                        accept="image/webp,image/jpeg,image/png"
                        multiple
                        disabled={uploadingImage}
                        onChange={(e) => handleImageUpload(e.target.files)}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {!editingProduct ? (
                  <p className="mt-2 text-xs text-taupe">
                    Enregistrez d&apos;abord le produit pour téléverser ses photos sur Cloudflare R2.
                  </p>
                ) : editingProduct.images.length === 0 ? (
                  <p className="mt-3 text-xs text-taupe">Aucune photo pour ce modèle.</p>
                ) : (
                  <div className="mt-4 grid grid-cols-4 gap-3">
                    {editingProduct.images.map((img) => (
                      <div key={img.id} className="relative aspect-[3/4] border border-sand bg-linen">
                        <img src={img.url} alt={img.file_name} className="h-full w-full object-cover" />
                        {Boolean(img.is_cover) ? (
                          <span className="absolute start-1.5 top-1.5 bg-charcoal px-1.5 py-0.5 text-[9px] uppercase tracking-[0.12em] text-ivory">
                            Couverture
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetCoverImage(img.id)}
                            className="absolute start-1.5 top-1.5 border border-sand bg-ivory/95 px-1.5 py-0.5 text-[9px] uppercase tracking-[0.12em] text-charcoal hover:border-charcoal"
                          >
                            Définir couv.
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteImage(img.id)}
                          className="absolute end-1.5 top-1.5 bg-ivory/90 p-1 text-crimson hover:bg-crimson hover:text-white"
                          aria-label="Supprimer photo"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Multilingual Fields */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
                    Nom (FR) *
                  </label>
                  <input
                    required
                    value={form.name_fr}
                    onChange={(e) => setForm({ ...form, name_fr: e.target.value })}
                    className="w-full border border-sand bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
                    Nom (AR)
                  </label>
                  <input
                    dir="rtl"
                    value={form.name_ar}
                    onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
                    className="w-full border border-sand bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
                    Name (EN)
                  </label>
                  <input
                    value={form.name_en}
                    onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                    className="w-full border border-sand bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
                    Catégorie
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as ProductCategory })}
                    className="w-full border border-sand bg-white px-3 py-2 text-xs"
                  >
                    <option value="bottines">Bottines</option>
                    <option value="bottes-hautes">Bottes Hautes</option>
                    <option value="chelsea">Chelsea</option>
                    <option value="sabots-mules">Sabots / Mules</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
                    Matière
                  </label>
                  <select
                    value={form.material}
                    onChange={(e) => setForm({ ...form, material: e.target.value as ProductMaterial })}
                    className="w-full border border-sand bg-white px-3 py-2 text-xs"
                  >
                    <option value="cuir">Cuir</option>
                    <option value="daim">Daim</option>
                    <option value="cuir-daim">Cuir &amp; Daim</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
                    Prix (DA) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={form.price_dzd}
                    onChange={(e) => setForm({ ...form, price_dzd: Number(e.target.value) })}
                    className="w-full border border-sand bg-white px-3 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
                    Ancien Prix (DA)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.compare_at_price_dzd}
                    onChange={(e) => setForm({ ...form, compare_at_price_dzd: e.target.value })}
                    className="w-full border border-sand bg-white px-3 py-2 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
                    Talon
                  </label>
                  <input
                    value={form.heel_height}
                    onChange={(e) => setForm({ ...form, heel_height: e.target.value })}
                    placeholder="7 cm"
                    className="w-full border border-sand bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
                    Badge
                  </label>
                  <select
                    value={form.badge}
                    onChange={(e) => setForm({ ...form, badge: e.target.value as ProductBadge })}
                    className="w-full border border-sand bg-white px-3 py-2 text-xs"
                  >
                    <option value="none">Aucun</option>
                    <option value="nouveau">Nouveau</option>
                    <option value="semelle-rouge">Édition Semelle Rouge</option>
                    <option value="edition-limitee">Édition Limitée</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 pt-5 text-xs">
                  <input
                    type="checkbox"
                    checked={form.is_published}
                    onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                  />
                  <span>Publié</span>
                </label>
                <label className="flex items-center gap-2 pt-5 text-xs">
                  <input
                    type="checkbox"
                    checked={form.is_featured_hero}
                    onChange={(e) => setForm({ ...form, is_featured_hero: e.target.checked })}
                  />
                  <span>Featured Hero</span>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
                    Description (FR)
                  </label>
                  <textarea
                    rows={3}
                    value={form.description_fr}
                    onChange={(e) => setForm({ ...form, description_fr: e.target.value })}
                    className="w-full border border-sand bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
                    Description (AR)
                  </label>
                  <textarea
                    rows={3}
                    dir="rtl"
                    value={form.description_ar}
                    onChange={(e) => setForm({ ...form, description_ar: e.target.value })}
                    className="w-full border border-sand bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
                    Description (EN)
                  </label>
                  <textarea
                    rows={3}
                    value={form.description_en}
                    onChange={(e) => setForm({ ...form, description_en: e.target.value })}
                    className="w-full border border-sand bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Color × Size (36-41) Stock Matrix */}
              <div className="border border-sand bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-charcoal">
                    Matrice Couleurs × Pointures EU (36–41)
                  </p>
                  <button
                    type="button"
                    onClick={() => setMatrix([...matrix, defaultStockRow('Camel', '#B58454')])}
                    className="border border-sand bg-ivory px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-charcoal hover:border-charcoal"
                  >
                    + Ajouter Couleur
                  </button>
                </div>

                <div className="space-y-4">
                  {matrix.map((row, rIdx) => (
                    <div key={rIdx} className="border border-sand bg-ivory/60 p-3">
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                        <input
                          value={row.color_name_fr}
                          onChange={(e) => {
                            const next = [...matrix]
                            next[rIdx] = { ...row, color_name_fr: e.target.value }
                            setMatrix(next)
                          }}
                          placeholder="Couleur FR"
                          className="border border-sand bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          dir="rtl"
                          value={row.color_name_ar}
                          onChange={(e) => {
                            const next = [...matrix]
                            next[rIdx] = { ...row, color_name_ar: e.target.value }
                            setMatrix(next)
                          }}
                          placeholder="اللون AR"
                          className="border border-sand bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          value={row.color_name_en}
                          onChange={(e) => {
                            const next = [...matrix]
                            next[rIdx] = { ...row, color_name_en: e.target.value }
                            setMatrix(next)
                          }}
                          placeholder="Color EN"
                          className="border border-sand bg-white px-2.5 py-1.5 text-xs"
                        />
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={row.color_hex}
                            onChange={(e) => {
                              const next = [...matrix]
                              next[rIdx] = { ...row, color_hex: e.target.value }
                              setMatrix(next)
                            }}
                            className="h-8 w-8 cursor-pointer border border-sand bg-white p-0.5"
                          />
                          <input
                            value={row.color_hex}
                            onChange={(e) => {
                              const next = [...matrix]
                              next[rIdx] = { ...row, color_hex: e.target.value }
                              setMatrix(next)
                            }}
                            className="w-full border border-sand bg-white px-2 py-1.5 text-xs tabular-nums"
                          />
                        </div>
                        {matrix.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setMatrix(matrix.filter((_, i) => i !== rIdx))}
                            className="border border-sand bg-white px-2 py-1 text-[10px] uppercase text-crimson hover:border-crimson"
                          >
                            Retirer
                          </button>
                        )}
                      </div>

                      <div className="mt-3 grid grid-cols-6 gap-2">
                        {EU_SIZES.map((sz) => (
                          <div key={sz}>
                            <label className="mb-1 block text-center text-[10px] font-medium text-taupe">
                              EU {sz}
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={row.stocks[sz] ?? 0}
                              onChange={(e) => {
                                const next = [...matrix]
                                next[rIdx] = {
                                  ...row,
                                  stocks: { ...row.stocks, [sz]: Math.max(0, Number(e.target.value)) },
                                }
                                setMatrix(next)
                              }}
                              className="w-full border border-sand bg-white py-1.5 text-center text-xs tabular-nums"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-sand pt-4">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="border border-sand bg-white px-5 py-2.5 text-xs uppercase tracking-[0.14em] text-charcoal"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="border border-charcoal bg-charcoal px-6 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-ivory disabled:opacity-60"
                >
                  {saving ? 'Enregistrement…' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
