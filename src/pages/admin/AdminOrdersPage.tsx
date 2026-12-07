import React, { useEffect, useState } from 'react'
import { Download, MessageCircle, Search } from 'lucide-react'
import { adminApi, ApiError } from '@/lib/api'
import { buildOrderConfirmationWhatsAppUrl, formatDZD } from '@/lib/format'
import { ORDER_STATUS_LABELS } from '@/lib/i18n'
import type { AdminOrder, OrderStatus, StoreWilaya } from '@/lib/types'

const STATUSES: OrderStatus[] = ['nouvelle', 'confirmee', 'expediee', 'livree', 'annulee']

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [wilayas, setWilayas] = useState<StoreWilaya[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [wilayaFilter, setWilayaFilter] = useState('')
  const [sourceFilter, setSourceFilter] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 4000)
  }

  useEffect(() => {
    adminApi
      .listWilayas()
      .then((res) => setWilayas(res.wilayas))
      .catch(() => {})
  }, [])

  const loadOrders = async () => {
    setLoading(true)
    try {
      const res = await adminApi.listOrders({
        status: statusFilter || undefined,
        wilaya_code: wilayaFilter || undefined,
        source: sourceFilter || undefined,
        q: query.trim() || undefined,
        page,
        limit: 50,
      })
      setOrders(res.orders)
      setTotalPages(Math.max(1, res.pagination.total_pages))
      setTotalCount(res.pagination.total)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadOrders()
  }, [statusFilter, wilayaFilter, sourceFilter, page])

  const handleStatusChange = async (order: AdminOrder, nextStatus: OrderStatus) => {
    try {
      const res = await adminApi.updateOrder(order.id, { status: nextStatus })
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                status: nextStatus,
                stock_restored: res.restocked ? 1 : o.stock_restored,
              }
            : o,
        ),
      )
      if (res.restocked) {
        showToast(
          `Commande ${order.order_number} annulée — stock restauré (+${order.quantity} en T.${order.size_eu}).`,
        )
      } else {
        showToast(`Statut de ${order.order_number} mis à jour : ${ORDER_STATUS_LABELS.fr[nextStatus]}.`)
      }
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Erreur lors de la mise à jour.')
    }
  }

  const exportUrl = statusFilter
    ? `/api/admin/orders/export?status=${encodeURIComponent(statusFilter)}`
    : '/api/admin/orders/export'

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sand pb-5">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-gold">
            LOGISTIQUE COD
          </p>
          <h1 className="mt-1 font-serif text-3xl font-light text-charcoal">
            Commandes ({totalCount})
          </h1>
        </div>

        <a
          href={exportUrl}
          className="inline-flex items-center gap-2 border border-charcoal bg-charcoal px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-ivory hover:bg-charcoal/90"
        >
          <Download className="h-3.5 w-3.5" />
          Exporter CSV
        </a>
      </div>

      {toast && (
        <div className="mt-4 border border-gold bg-linen px-4 py-2.5 text-xs text-charcoal">
          {toast}
        </div>
      )}

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          setPage(1)
          void loadOrders()
        }}
        className="mt-5 grid grid-cols-1 gap-3 border border-sand bg-white p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="relative lg:col-span-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par réf (ALY-…), nom ou téléphone…"
            className="w-full border border-sand bg-ivory py-2 pe-9 ps-3 text-xs focus:border-charcoal focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Rechercher"
            className="absolute end-2.5 top-1/2 -translate-y-1/2 text-taupe hover:text-charcoal"
          >
            <Search className="h-3.5 w-3.5" />
          </button>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setPage(1)
          }}
          className="border border-sand bg-ivory px-3 py-2 text-xs"
        >
          <option value="">Tous les statuts</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_LABELS.fr[s]}
            </option>
          ))}
        </select>

        <select
          value={wilayaFilter}
          onChange={(e) => {
            setWilayaFilter(e.target.value)
            setPage(1)
          }}
          className="border border-sand bg-ivory px-3 py-2 text-xs"
        >
          <option value="">Toutes les Wilayas</option>
          {wilayas.map((w) => (
            <option key={w.code} value={w.code}>
              {w.code} - {w.name_fr}
            </option>
          ))}
        </select>

        <select
          value={sourceFilter}
          onChange={(e) => {
            setSourceFilter(e.target.value)
            setPage(1)
          }}
          className="border border-sand bg-ivory px-3 py-2 text-xs"
        >
          <option value="">Toutes les sources</option>
          <option value="ig">Instagram (ig)</option>
          <option value="fb">Facebook (fb)</option>
          <option value="direct">Direct</option>
          <option value="other">Autre</option>
        </select>
      </form>

      {/* Orders Table */}
      <div className="mt-5 overflow-x-auto border border-sand bg-white">
        {loading ? (
          <div className="h-48 animate-pulse bg-linen/40" />
        ) : orders.length === 0 ? (
          <p className="px-6 py-12 text-center text-xs text-taupe">
            Aucune commande ne correspond à ces filtres.
          </p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sand bg-linen/50 text-[10px] uppercase tracking-[0.16em] text-taupe">
              <tr>
                <th className="px-4 py-3 font-medium">Réf / Source</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Article</th>
                <th className="px-4 py-3 font-medium">Livraison</th>
                <th className="px-4 py-3 font-medium">Total COD</th>
                <th className="px-4 py-3 font-medium">Statut</th>
                <th className="px-4 py-3 text-right font-medium">WhatsApp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand">
              {orders.map((o) => {
                const wilayaLabel = `${o.wilaya_code} - ${o.wilaya_name_fr ?? ''}`.trim()
                const waUrl = buildOrderConfirmationWhatsAppUrl({
                  customerPhone: o.customer_phone,
                  customerName: o.customer_name,
                  orderRef: o.order_number,
                  productSummary: `${o.product_snapshot_name} (${o.color_name}, T.${o.size_eu} ×${o.quantity})`,
                  wilayaLabel,
                  deliveryType: o.delivery_type === 'stop_desk' ? 'stop-desk' : 'domicile',
                  totalAmount: o.total_dzd,
                })

                return (
                  <tr key={o.id} className="hover:bg-ivory/60">
                    <td className="px-4 py-3">
                      <div className="font-medium tabular-nums text-charcoal">{o.order_number}</div>
                      <div className="mt-0.5 inline-block border border-sand bg-ivory px-1.5 py-0.5 text-[9px] uppercase tracking-[0.14em] text-taupe">
                        {o.source}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-charcoal">{o.customer_name}</div>
                      <div className="text-[11px] text-taupe tabular-nums">{o.customer_phone}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-charcoal">{o.product_snapshot_name}</div>
                      <div className="text-[11px] text-taupe">
                        {o.color_name} • EU {o.size_eu} • ×{o.quantity}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-charcoal">{wilayaLabel}</div>
                      <div className="text-[11px] text-taupe">
                        {o.delivery_type === 'stop_desk' ? 'Stop Desk' : 'À Domicile'} — {o.commune}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium tabular-nums text-charcoal">
                      {formatDZD(o.total_dzd, 'fr')}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={o.status}
                        onChange={(e) => handleStatusChange(o, e.target.value as OrderStatus)}
                        className="border border-sand bg-ivory px-2.5 py-1.5 text-[11px] font-medium text-charcoal focus:border-charcoal focus:outline-none"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {ORDER_STATUS_LABELS.fr[s]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 border border-charcoal bg-ivory px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-charcoal hover:bg-charcoal hover:text-ivory"
                      >
                        <MessageCircle className="h-3 w-3" />
                        Confirmer
                      </a>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-xs text-taupe">
          <span>
            Page {page} / {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="border border-sand bg-white px-3 py-1.5 text-charcoal disabled:opacity-40"
            >
              Précédent
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="border border-sand bg-white px-3 py-1.5 text-charcoal disabled:opacity-40"
            >
              Suivant
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
