import React from 'react'
import { Link, NavLink, useNavigate, useOutletContext } from 'react-router-dom'
import {
  ExternalLink,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  Settings,
  ShoppingBag,
} from 'lucide-react'
import { authApi } from '@/lib/api'
import type { AdminUser } from '@/lib/types'

const NAV_ITEMS = [
  { to: '/admin', end: true, label: "Vue d'ensemble", icon: LayoutDashboard },
  { to: '/admin/products', end: false, label: 'Produits & Stock', icon: Package },
  { to: '/admin/orders', end: false, label: 'Commandes COD', icon: ShoppingBag },
  { to: '/admin/wilayas', end: false, label: '58 Wilayas', icon: MapPin },
  { to: '/admin/settings', end: false, label: 'Paramètres', icon: Settings },
]

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const context = useOutletContext<{ admin: AdminUser | null } | undefined>()

  const handleLogout = async () => {
    try {
      await authApi.logout()
    } finally {
      navigate('/admin/login', { replace: true })
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-ivory text-charcoal lg:flex-row">
      {/* Sidebar */}
      <aside className="flex flex-col border-b border-sand bg-linen/60 lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-e">
        <div className="flex items-center justify-between border-b border-sand px-5 py-4 lg:flex-col lg:items-start lg:py-6">
          <div>
            <p className="font-serif text-2xl font-light tracking-[0.26em] text-charcoal">ALYRIA</p>
            <p className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.28em] text-gold">
              ADMINISTRATION
            </p>
          </div>
          <Link
            to="/"
            target="_blank"
            className="inline-flex items-center gap-1.5 border border-sand bg-ivory px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-taupe hover:border-charcoal hover:text-charcoal lg:mt-4"
          >
            <span>Boutique</span>
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>

        <nav className="flex overflow-x-auto px-3 py-2 lg:flex-1 lg:flex-col lg:gap-1 lg:px-4 lg:py-5">
          {NAV_ITEMS.map(({ to, end, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2.5 border px-3.5 py-2.5 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors ${
                  isActive
                    ? 'border-charcoal bg-charcoal text-ivory'
                    : 'border-transparent text-taupe hover:border-sand hover:bg-ivory hover:text-charcoal'
                }`
              }
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.4} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="hidden border-t border-sand px-5 py-4 lg:block">
          {context?.admin && (
            <p className="mb-3 truncate text-[11px] text-taupe">{context.admin.email}</p>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 border border-sand bg-ivory px-3 py-2 text-[11px] font-medium uppercase tracking-[0.14em] text-charcoal transition-colors hover:border-charcoal"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.4} />
            Déconnexion
          </button>
        </div>
      </aside>

      {/* Main workspace */}
      <main className="flex-1 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  )
}
