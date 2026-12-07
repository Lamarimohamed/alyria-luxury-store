import React, { useEffect, useMemo, useState } from 'react'
import { Check, Search } from 'lucide-react'
import { adminApi, ApiError } from '@/lib/api'
import type { StoreWilaya } from '@/lib/types'

export function AdminWilayasPage() {
  const [wilayas, setWilayas] = useState<StoreWilaya[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingCode, setSavingCode] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 3000)
  }

  useEffect(() => {
    adminApi
      .listWilayas()
      .then((res) => setWilayas(res.wilayas))
      .finally(() => setLoading(false))
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return wilayas
    return wilayas.filter(
      (w) =>
        w.code.includes(q) ||
        w.name_fr.toLowerCase().includes(q) ||
        w.name_ar.toLowerCase().includes(q),
    )
  }, [wilayas, query])

  const updateLocal = (code: string, patch: Partial<StoreWilaya>) => {
    setWilayas((prev) => prev.map((w) => (w.code === code ? { ...w, ...patch } : w)))
  }

  const saveRow = async (w: StoreWilaya) => {
    setSavingCode(w.code)
    try {
      await adminApi.updateWilaya(w.code, {
        stop_desk_price_dzd: Number(w.stop_desk_price_dzd),
        home_delivery_price_dzd: Number(w.home_delivery_price_dzd),
        is_active: Boolean(w.is_active),
      })
      showToast(`Tarifs mis à jour pour ${w.code} - ${w.name_fr}.`)
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Erreur de sauvegarde.')
    } finally {
      setSavingCode(null)
    }
  }

  return (
    <div>
      <div className="border-b border-sand pb-5">
        <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-gold">
          TARIFS LIVRAISON
        </p>
        <h1 className="mt-1 font-serif text-3xl font-light text-charcoal">58 Wilayas d&apos;Algérie</h1>
      </div>

      {toast && (
        <div className="mt-4 border border-gold bg-linen px-4 py-2.5 text-xs text-charcoal">
          {toast}
        </div>
      )}

      <div className="relative mt-5 max-w-md">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filtrer par code ou nom (ex: 16, Alger, Oran)…"
          className="w-full border border-sand bg-white py-2.5 pe-9 ps-3.5 text-xs focus:border-charcoal focus:outline-none"
        />
        <Search className="pointer-events-none absolute end-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-taupe" />
      </div>

      <div className="mt-5 overflow-x-auto border border-sand bg-white">
        {loading ? (
          <div className="h-48 animate-pulse bg-linen/40" />
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sand bg-linen/50 text-[10px] uppercase tracking-[0.16em] text-taupe">
              <tr>
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Wilaya (FR / AR)</th>
                <th className="px-4 py-3 font-medium">Stop Desk (DA)</th>
                <th className="px-4 py-3 font-medium">À Domicile (DA)</th>
                <th className="px-4 py-3 font-medium">Active</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand">
              {filtered.map((w) => (
                <tr key={w.code} className="hover:bg-ivory/60">
                  <td className="px-4 py-2.5 font-medium tabular-nums">{w.code}</td>
                  <td className="px-4 py-2.5">
                    <span className="text-charcoal">{w.name_fr}</span>
                    <span className="ms-2 text-taupe">{w.name_ar}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="number"
                      min={0}
                      step={50}
                      value={w.stop_desk_price_dzd}
                      onChange={(e) =>
                        updateLocal(w.code, { stop_desk_price_dzd: Number(e.target.value) })
                      }
                      className="w-28 border border-sand bg-ivory px-2.5 py-1.5 text-xs tabular-nums focus:border-charcoal focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="number"
                      min={0}
                      step={50}
                      value={w.home_delivery_price_dzd}
                      onChange={(e) =>
                        updateLocal(w.code, { home_delivery_price_dzd: Number(e.target.value) })
                      }
                      className="w-28 border border-sand bg-ivory px-2.5 py-1.5 text-xs tabular-nums focus:border-charcoal focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="checkbox"
                      checked={Boolean(w.is_active)}
                      onChange={(e) => updateLocal(w.code, { is_active: e.target.checked })}
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      disabled={savingCode === w.code}
                      onClick={() => saveRow(w)}
                      className="inline-flex items-center gap-1 border border-charcoal bg-charcoal px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-ivory disabled:opacity-50"
                    >
                      <Check className="h-3 w-3" />
                      {savingCode === w.code ? '…' : 'Sauver'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
