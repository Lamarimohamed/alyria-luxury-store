import React, { useEffect, useState } from 'react'
import { Upload } from 'lucide-react'
import { adminApi, ApiError } from '@/lib/api'
import { compressImageForUpload } from '@/lib/image-compress'
import type { StoreSettings } from '@/lib/types'

export function AdminSettingsPage() {
  const [settings, setSettings] = useState<StoreSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingSlot, setUploadingSlot] = useState<'hero' | 'logo' | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 3500)
  }

  useEffect(() => {
    adminApi
      .getSettings()
      .then((res) => setSettings(res.settings))
      .finally(() => setLoading(false))
  }, [])

  const handleUpload = async (slot: 'hero' | 'logo', files: FileList | null) => {
    const raw = files?.[0]
    if (!raw || !settings) return
    setUploadingSlot(slot)
    try {
      const compressed = await compressImageForUpload(raw, {
        maxWidth: slot === 'logo' ? 800 : 1400,
        quality: 0.86,
        preserveTransparency: slot === 'logo',
      })
      const res = await adminApi.uploadBrandingMedia(slot, compressed)
      setSettings({
        ...settings,
        ...(slot === 'hero'
          ? { hero_r2_key: res.r2_key, hero_url: res.url }
          : { logo_r2_key: res.r2_key, logo_url: res.url }),
      })
      showToast(slot === 'logo' ? 'Logo ALYRIA mis à jour sur R2.' : 'Photo Hero mise à jour sur R2.')
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Erreur téléversement.')
    } finally {
      setUploadingSlot(null)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!settings || saving) return
    setSaving(true)
    try {
      await adminApi.updateSettings({
        announcement_fr: settings.announcement_fr,
        announcement_ar: settings.announcement_ar,
        announcement_en: settings.announcement_en,
        hero_eyebrow_fr: settings.hero_eyebrow_fr,
        hero_eyebrow_ar: settings.hero_eyebrow_ar,
        hero_eyebrow_en: settings.hero_eyebrow_en,
        hero_title_fr: settings.hero_title_fr,
        hero_title_ar: settings.hero_title_ar,
        hero_title_en: settings.hero_title_en,
        hero_subtitle_fr: settings.hero_subtitle_fr,
        hero_subtitle_ar: settings.hero_subtitle_ar,
        hero_subtitle_en: settings.hero_subtitle_en,
        hero_cta_fr: settings.hero_cta_fr,
        hero_cta_ar: settings.hero_cta_ar,
        hero_cta_en: settings.hero_cta_en,
        whatsapp_number: settings.whatsapp_number,
        instagram_url: settings.instagram_url,
        email: settings.email,
        meta_pixel_id: settings.meta_pixel_id || null,
      })
      showToast('Paramètres boutique enregistrés.')
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Erreur lors de la sauvegarde.')
    } finally {
      setSaving(false)
    }
  }

  if (loading || !settings) {
    return <div className="h-64 animate-pulse border border-sand bg-linen/40" />
  }

  return (
    <div>
      <div className="border-b border-sand pb-5">
        <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-gold">
          IDENTITÉ &amp; TRACKING
        </p>
        <h1 className="mt-1 font-serif text-3xl font-light text-charcoal">Paramètres Boutique</h1>
      </div>

      {toast && (
        <div className="mt-4 border border-gold bg-linen px-4 py-2.5 text-xs text-charcoal">
          {toast}
        </div>
      )}

      {/* Branding Media Uploads (R2) */}
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="border border-sand bg-white p-5">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-taupe">
            Logo ALYRIA (PNG transparent)
          </p>
          <div className="mt-3 flex h-24 items-center justify-center border border-sand bg-ivory p-3">
            {settings.logo_url ? (
              <img src={settings.logo_url} alt="Logo" className="max-h-16 object-contain" />
            ) : (
              <span className="font-serif text-xl tracking-[0.26em] text-taupe">ALYRIA</span>
            )}
          </div>
          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 border border-charcoal bg-charcoal px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-ivory">
            <Upload className="h-3 w-3" />
            {uploadingSlot === 'logo' ? 'Envoi…' : 'Téléverser Logo'}
            <input
              type="file"
              accept="image/png,image/webp"
              disabled={uploadingSlot !== null}
              onChange={(e) => handleUpload('logo', e.target.files)}
              className="hidden"
            />
          </label>
        </div>

        <div className="border border-sand bg-white p-5">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-taupe">
            Photo Éditoriale Hero
          </p>
          <div className="mt-3 flex h-24 items-center justify-center overflow-hidden border border-sand bg-ivory">
            {settings.hero_url ? (
              <img src={settings.hero_url} alt="Hero" className="h-full w-full object-cover" />
            ) : (
              <span className="text-xs text-taupe">Aucune image Hero</span>
            )}
          </div>
          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 border border-charcoal bg-charcoal px-4 py-2 text-[10px] font-medium uppercase tracking-[0.14em] text-ivory">
            <Upload className="h-3 w-3" />
            {uploadingSlot === 'hero' ? 'Envoi…' : 'Téléverser Hero'}
            <input
              type="file"
              accept="image/webp,image/jpeg,image/png"
              disabled={uploadingSlot !== null}
              onChange={(e) => handleUpload('hero', e.target.files)}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <form onSubmit={handleSave} className="mt-6 space-y-6 border border-sand bg-white p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
              Barre d&apos;annonce (FR)
            </label>
            <input
              value={settings.announcement_fr}
              onChange={(e) => setSettings({ ...settings, announcement_fr: e.target.value })}
              className="w-full border border-sand bg-ivory px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
              Barre d&apos;annonce (AR)
            </label>
            <input
              dir="rtl"
              value={settings.announcement_ar}
              onChange={(e) => setSettings({ ...settings, announcement_ar: e.target.value })}
              className="w-full border border-sand bg-ivory px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
              Announcement Bar (EN)
            </label>
            <input
              value={settings.announcement_en}
              onChange={(e) => setSettings({ ...settings, announcement_en: e.target.value })}
              className="w-full border border-sand bg-ivory px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
              Titre Hero (FR)
            </label>
            <input
              value={settings.hero_title_fr}
              onChange={(e) => setSettings({ ...settings, hero_title_fr: e.target.value })}
              className="w-full border border-sand bg-ivory px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
              Titre Hero (AR)
            </label>
            <input
              dir="rtl"
              value={settings.hero_title_ar}
              onChange={(e) => setSettings({ ...settings, hero_title_ar: e.target.value })}
              className="w-full border border-sand bg-ivory px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
              Hero Title (EN)
            </label>
            <input
              value={settings.hero_title_en}
              onChange={(e) => setSettings({ ...settings, hero_title_en: e.target.value })}
              className="w-full border border-sand bg-ivory px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
              Sous-titre Hero (FR)
            </label>
            <textarea
              rows={2}
              value={settings.hero_subtitle_fr}
              onChange={(e) => setSettings({ ...settings, hero_subtitle_fr: e.target.value })}
              className="w-full border border-sand bg-ivory px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
              Sous-titre Hero (AR)
            </label>
            <textarea
              rows={2}
              dir="rtl"
              value={settings.hero_subtitle_ar}
              onChange={(e) => setSettings({ ...settings, hero_subtitle_ar: e.target.value })}
              className="w-full border border-sand bg-ivory px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
              Hero Subtitle (EN)
            </label>
            <textarea
              rows={2}
              value={settings.hero_subtitle_en}
              onChange={(e) => setSettings({ ...settings, hero_subtitle_en: e.target.value })}
              className="w-full border border-sand bg-ivory px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-sand pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
              WhatsApp (sans +)
            </label>
            <input
              dir="ltr"
              value={settings.whatsapp_number}
              onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
              className="w-full border border-sand bg-ivory px-3 py-2 text-xs tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
              Instagram URL
            </label>
            <input
              dir="ltr"
              value={settings.instagram_url}
              onChange={(e) => setSettings({ ...settings, instagram_url: e.target.value })}
              className="w-full border border-sand bg-ivory px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
              Email Contact
            </label>
            <input
              dir="ltr"
              type="email"
              value={settings.email}
              onChange={(e) => setSettings({ ...settings, email: e.target.value })}
              className="w-full border border-sand bg-ivory px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-taupe">
              Meta Pixel ID (IG / FB Ads)
            </label>
            <input
              dir="ltr"
              value={settings.meta_pixel_id ?? ''}
              onChange={(e) => setSettings({ ...settings, meta_pixel_id: e.target.value || null })}
              placeholder="123456789012345"
              className="w-full border border-sand bg-ivory px-3 py-2 text-xs tabular-nums"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-sand pt-4">
          <button
            type="submit"
            disabled={saving}
            className="border border-charcoal bg-charcoal px-6 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-ivory disabled:opacity-60"
          >
            {saving ? 'Enregistrement…' : 'Enregistrer les Paramètres'}
          </button>
        </div>
      </form>
    </div>
  )
}
