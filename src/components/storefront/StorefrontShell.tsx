import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, MessageCircle, X } from 'lucide-react'
import { toWhatsAppInternational } from '@/lib/format'
import { UI_COPY, type Locale } from '@/lib/i18n'
import { MetaPixel } from './MetaPixel'
import { useStorefront } from './StorefrontProvider'

function InstagramMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

const LOCALES: Locale[] = ['fr', 'ar', 'en']

export function StorefrontShell({ children }: { children: React.ReactNode }) {
  const { locale, setLocale, settings } = useStorefront()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const copy = UI_COPY[locale]

  const announcement =
    locale === 'ar'
      ? settings.announcement_ar || settings.announcement_fr
      : locale === 'en'
        ? settings.announcement_en || settings.announcement_fr
        : settings.announcement_fr

  const whatsappUrl = `https://wa.me/${toWhatsAppInternational(settings.whatsapp_number)}`

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-charcoal">
      <MetaPixel pixelId={settings.meta_pixel_id} />

      {/* 1. Top Announcement Bar */}
      <div className="bg-charcoal px-4 py-2 text-center text-[11px] font-normal tracking-[0.14em] text-ivory">
        <p className="mx-auto max-w-7xl truncate">{announcement}</p>
      </div>

      {/* 2. Minimalist Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-sand bg-ivory/95 backdrop-blur-xs">
        <div className="mx-auto grid max-w-7xl grid-cols-3 items-center px-4 py-3.5 sm:px-6 lg:px-10">
          {/* Left: Navigation (Desktop) / Menu Trigger (Mobile) */}
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Menu"
              className="flex h-9 w-9 items-center justify-center text-charcoal lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" strokeWidth={1.3} />
              ) : (
                <Menu className="h-5 w-5" strokeWidth={1.3} />
              )}
            </button>

            <nav className="hidden items-center gap-7 lg:flex" aria-label="Navigation principale">
              <Link
                to="/#collection"
                className="text-[11px] font-medium uppercase tracking-[0.16em] text-charcoal transition-colors hover:text-gold"
              >
                {copy.navCollection}
              </Link>
              <Link
                to="/suivi"
                className="text-[11px] font-medium uppercase tracking-[0.16em] text-taupe transition-colors hover:text-charcoal"
              >
                {copy.navTrack}
              </Link>
            </nav>
          </div>

          {/* Center: ALYRIA Brand Wordmark / Logo Slot */}
          <div className="flex justify-center">
            <Link to="/" className="group flex flex-col items-center text-center">
              {settings.logo_url ? (
                <img
                  src={settings.logo_url}
                  alt="ALYRIA"
                  className="h-8 w-auto object-contain sm:h-9"
                />
              ) : (
                <span className="font-serif text-2xl font-light tracking-[0.26em] text-charcoal sm:text-[28px]">
                  ALYRIA
                </span>
              )}
              <span className="mt-0.5 text-[8px] font-medium uppercase tracking-[0.34em] text-taupe transition-colors group-hover:text-gold sm:text-[9px]">
                {copy.brandSubtitle}
              </span>
            </Link>
          </div>

          {/* Right: Language Toggle */}
          <div className="flex items-center justify-end gap-2 sm:gap-4">
            <div
              className="flex items-center gap-1 border border-sand bg-ivory px-1.5 py-1"
              role="group"
              aria-label="Langue"
            >
              {LOCALES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  className={`px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] transition-colors ${
                    locale === code
                      ? 'bg-charcoal text-ivory'
                      : 'text-taupe hover:text-charcoal'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <nav className="border-t border-sand bg-ivory px-6 py-5 lg:hidden">
            <div className="flex flex-col gap-4">
              <Link
                to="/#collection"
                onClick={() => setMobileMenuOpen(false)}
                className="text-xs font-medium uppercase tracking-[0.18em] text-charcoal"
              >
                {copy.navCollection}
              </Link>
              <Link
                to="/suivi"
                onClick={() => setMobileMenuOpen(false)}
                className="text-xs font-medium uppercase tracking-[0.18em] text-taupe"
              >
                {copy.navTrack}
              </Link>
            </div>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Clean Editorial Footer */}
      <footer className="border-t border-sand bg-linen/50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <p className="font-serif text-2xl font-light tracking-[0.26em] text-charcoal">
                ALYRIA
              </p>
              <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.34em] text-gold">
                {copy.brandSubtitle}
              </p>
              <p className="mt-4 max-w-sm text-xs leading-relaxed text-taupe">
                {copy.footerTagline}
              </p>
            </div>

            <div className="md:col-span-4">
              <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-taupe">
                {copy.footerFollow}
              </p>
              <div className="mt-4 flex flex-col gap-3 text-xs">
                <a
                  href={settings.instagram_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2.5 text-charcoal transition-colors hover:text-gold"
                >
                  <InstagramMark className="h-4 w-4" />
                  <span>@alyria.world</span>
                </a>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2.5 text-charcoal transition-colors hover:text-gold"
                >
                  <MessageCircle className="h-4 w-4" strokeWidth={1.3} />
                  <span>WhatsApp Boutique</span>
                </a>
              </div>
            </div>

            <div className="md:col-span-3">
              <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-taupe">
                {copy.footerContact}
              </p>
              <div className="mt-4 flex flex-col gap-3 text-xs">
                <Link to="/suivi" className="text-charcoal transition-colors hover:text-gold">
                  {copy.navTrack}
                </Link>
                <span className="text-taupe">{settings.email}</span>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-sand pt-6 text-[11px] text-taupe">
            <p>© {new Date().getFullYear()} ALYRIA — Women&apos;s World. Algérie.</p>
            <Link
              to="/admin"
              className="text-[11px] tracking-[0.12em] text-taupe/70 transition-colors hover:text-charcoal"
            >
              {copy.footerAdmin}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
