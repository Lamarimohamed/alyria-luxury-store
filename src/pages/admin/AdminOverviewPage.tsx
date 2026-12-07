import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminApi } from '@/lib/api'
import { formatDZD } from '@/lib/format'
import { ORDER_STATUS_LABELS } from '@/lib/i18n'
import type { AdminOrder, AdminOverviewKpis } from '@/lib/types'

export function AdminOverviewPage() {
  const [kpis, setKpis] = useState<AdminOverviewKpis | null>(null)
  const [recentOrders, setRecentOrders] = useState<AdminOrder[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.all([adminApi.overview(), adminApi.listOrders({ limit: 8, page: 1 })])
      .then(([ov, ord]) => {
        if (!active) return
        setKpis(ov.kpis)
        setRecentOrders(ord.orders)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const todayIso = new Date().toISOString().slice(0, 10)
  const ordersToday = recentOrders.filter((o) => o.created_at.startsWith(todayIso)).length

  return (
    <div>
      <div className="border-b border-sand pb-5">
        <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-gold">
          TABLEAU DE BORD
        </p>
        <h1 className="mt-1 font-serif text-3xl font-light text-charcoal">Vue d&apos;ensemble</h1>
      </div>

      {loading || !kpis ? (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse border border-sand bg-linen/50" />
          ))}
        </div>
      ) : (
        <>
          {/* 4 Luxury KPI Cards */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-sand bg-white p-5">
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-taupe">
                Commandes Aujourd&apos;hui
              </p>
              <p className="mt-3 font-serif text-3xl font-light text-charcoal tabular-nums">
                {ordersToday}
              </p>
              <p className="mt-1 text-[11px] text-taupe tabular-nums">
                Total cumulé : {kpis.total_orders}
              </p>
            </div>

            <div className="border border-sand bg-white p-5">
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-taupe">
                En Attente Confirmation
              </p>
              <p className="mt-3 font-serif text-3xl font-light text-gold tabular-nums">
                {kpis.new_orders}
              </p>
              <p className="mt-1 text-[11px] text-taupe">Statut « Nouvelle »</p>
            </div>

            <div className="border border-sand bg-white p-5">
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-taupe">
                CA Livré (DA)
              </p>
              <p className="mt-3 font-serif text-3xl font-light text-charcoal tabular-nums">
                {formatDZD(kpis.delivered_revenue_dzd, 'fr')}
              </p>
              <p className="mt-1 text-[11px] text-taupe tabular-nums">
                Actif : {formatDZD(kpis.active_revenue_dzd, 'fr')}
              </p>
            </div>

            <div className="border border-sand bg-white p-5">
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-taupe">
                Produits Publiés
              </p>
              <p className="mt-3 font-serif text-3xl font-light text-charcoal tabular-nums">
                {kpis.published_products} / {kpis.total_products}
              </p>
              <p className="mt-1 text-[11px] text-taupe tabular-nums">
                Stock faible (≤2) : {kpis.low_stock_variants} variantes
              </p>
            </div>
          </div>

          {/* Traffic Source Breakdown */}
          <div className="mt-6 flex flex-wrap items-center gap-3 border border-sand bg-linen/50 px-5 py-3.5 text-xs">
            <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-taupe">
              Sources Commandes :
            </span>
            <span className="border border-sand bg-ivory px-2.5 py-1 tabular-nums">
              Instagram : <strong>{kpis.orders_by_source.ig ?? 0}</strong>
            </span>
            <span className="border border-sand bg-ivory px-2.5 py-1 tabular-nums">
              Facebook : <strong>{kpis.orders_by_source.fb ?? 0}</strong>
            </span>
            <span className="border border-sand bg-ivory px-2.5 py-1 tabular-nums">
              Direct : <strong>{kpis.orders_by_source.direct ?? 0}</strong>
            </span>
          </div>

          {/* Recent Orders */}
          <div className="mt-8 border border-sand bg-white">
            <div className="flex items-center justify-between border-b border-sand px-5 py-4">
              <h2 className="font-serif text-xl font-normal text-charcoal">
                Dernières Commandes COD
              </h2>
              <Link
                to="/admin/orders"
                className="text-[11px] font-medium uppercase tracking-[0.16em] text-gold hover:text-charcoal"
              >
                Voir tout →
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <p className="px-5 py-10 text-center text-xs text-taupe">
                Aucune commande enregistrée pour le moment.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-sand bg-linen/50 text-[10px] uppercase tracking-[0.16em] text-taupe">
                    <tr>
                      <th className="px-4 py-3 font-medium">Référence</th>
                      <th className="px-4 py-3 font-medium">Cliente</th>
                      <th className="px-4 py-3 font-medium">Article</th>
                      <th className="px-4 py-3 font-medium">Wilaya</th>
                      <th className="px-4 py-3 font-medium">Source</th>
                      <th className="px-4 py-3 font-medium">Total</th>
                      <th className="px-4 py-3 font-medium">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand">
                    {recentOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-ivory/60">
                        <td className="px-4 py-3 font-medium tabular-nums">{o.order_number}</td>
                        <td className="px-4 py-3">
                          <div className="text-charcoal">{o.customer_name}</div>
                          <div className="text-[11px] text-taupe tabular-nums">{o.customer_phone}</div>
                        </td>
                        <td className="px-4 py-3 text-charcoal">
                          {o.product_snapshot_name} ({o.color_name}, T.{o.size_eu}
                          {o.quantity > 1 ? ` ×${o.quantity}` : ''})
                        </td>
                        <td className="px-4 py-3 text-taupe">
                          {o.wilaya_code} - {o.wilaya_name_fr}
                        </td>
                        <td className="px-4 py-3 uppercase text-taupe">{o.source}</td>
                        <td className="px-4 py-3 font-medium tabular-nums">
                          {formatDZD(o.total_dzd, 'fr')}
                        </td>
                        <td className="px-4 py-3">
                          <span className="border border-sand bg-ivory px-2 py-0.5 text-[10px] uppercase tracking-[0.12em]">
                            {ORDER_STATUS_LABELS.fr[o.status]}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
