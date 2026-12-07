'use client'

import React, { useState } from 'react'
import { buildOrderConfirmationWhatsAppUrl, formatDZD } from '@/lib/format'
import styles from './AlyriaAdmin.module.css'

export interface AdminOrderRow {
  id: string | number
  orderRef: string
  customerName: string
  phone: string
  wilayaLabel: string
  deliveryType: string
  productSummary: string
  totalAmount: number
  status: string
  createdAt: string
}

interface AlyriaDashboardClientProps {
  kpis: {
    ordersToday: number
    pendingConfirmation: number
    totalRevenue: number
    activeProducts: number
  }
  initialOrders: AdminOrderRow[]
}

const STATUS_OPTIONS = [
  { value: 'nouvelle', label: 'Nouvelle' },
  { value: 'confirmee', label: 'Confirmée' },
  { value: 'expediee', label: 'Expédiée' },
  { value: 'livree', label: 'Livrée' },
  { value: 'annulee', label: 'Annulée' },
] as const

export function AlyriaDashboardClient({
  kpis,
  initialOrders,
}: AlyriaDashboardClientProps) {
  const [orders, setOrders] = useState<AdminOrderRow[]>(initialOrders)
  const [savingId, setSavingId] = useState<string | number | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (message: string) => {
    setToast(message)
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current))
    }, 3500)
  }

  const handleStatusChange = async (orderId: string | number, nextStatus: string) => {
    setSavingId(orderId)
    try {
      const response = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: nextStatus }),
      })
      if (!response.ok) {
        throw new Error('Impossible de mettre à jour le statut')
      }
      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId ? { ...order, status: nextStatus } : order,
        ),
      )
      showToast('Statut de la commande mis à jour avec succès.')
    } catch {
      showToast('Erreur lors de la mise à jour du statut.')
    } finally {
      setSavingId(null)
    }
  }

  const pendingLive = orders.filter((o) => o.status === 'nouvelle').length

  return (
    <section className={styles.shell}>
      <div className={styles.header}>
        <div>
          <p className={styles.brandEyebrow}>ALYRIA — WOMEN&apos;S WORLD</p>
          <h2 className={styles.title}>Tableau de Bord Boutique</h2>
          <p className={styles.subtitle}>
            Suivi des commandes paiement à la livraison (58 Wilayas), catalogue et paramètres.
          </p>
        </div>
        <div className={styles.quickActions}>
          <a href="/admin/collections/products/create" className={styles.btnPrimary}>
            + Nouveau Produit
          </a>
          <a href="/admin/collections/wilayas" className={styles.btnSecondary}>
            Tarifs 58 Wilayas
          </a>
          <a href="/admin/globals/storefront-settings" className={styles.btnSecondary}>
            Paramètres Boutique
          </a>
          <a href="/api/orders-export" className={styles.btnSecondary}>
            Exporter CSV
          </a>
          <a href="/" target="_blank" rel="noreferrer" className={styles.btnSecondary}>
            Voir la Boutique
          </a>
        </div>
      </div>

      {toast && (
        <div className={styles.toast} role="status">
          {toast}
        </div>
      )}

      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <p className={styles.kpiLabel}>Commandes Aujourd&apos;hui</p>
          <p className={styles.kpiValue}>{kpis.ordersToday}</p>
          <p className={styles.kpiHint}>Nouvelles demandes reçues ce jour</p>
        </div>
        <div className={styles.kpiCard}>
          <p className={styles.kpiLabel}>En Attente de Confirmation</p>
          <p className={styles.kpiValue}>{Math.max(kpis.pendingConfirmation, pendingLive)}</p>
          <p className={styles.kpiHint}>À confirmer par téléphone ou WhatsApp</p>
        </div>
        <div className={styles.kpiCard}>
          <p className={styles.kpiLabel}>Chiffre d&apos;Affaires Total</p>
          <p className={styles.kpiValue}>{formatDZD(kpis.totalRevenue, 'fr')}</p>
          <p className={styles.kpiHint}>Hors commandes annulées</p>
        </div>
        <div className={styles.kpiCard}>
          <p className={styles.kpiLabel}>Produits Actifs</p>
          <p className={styles.kpiValue}>{kpis.activeProducts}</p>
          <p className={styles.kpiHint}>Publiés en ligne sur la boutique</p>
        </div>
      </div>

      <div className={styles.sectionHeader}>
        <h3 className={styles.sectionTitle}>Dernières Commandes COD</h3>
        <a href="/admin/collections/orders" className={styles.btnSecondary}>
          Toutes les Commandes
        </a>
      </div>

      <div className={styles.tableWrap}>
        {orders.length === 0 ? (
          <div className={styles.empty}>
            Aucune commande enregistrée pour le moment. Les commandes passées depuis la boutique apparaîtront ici en temps réel.
          </div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Référence</th>
                <th>Cliente</th>
                <th>Wilaya &amp; Mode</th>
                <th>Article / Couleur / Taille</th>
                <th>Total</th>
                <th>Statut</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const waUrl = buildOrderConfirmationWhatsAppUrl({
                  customerPhone: order.phone,
                  customerName: order.customerName,
                  orderRef: order.orderRef,
                  productSummary: order.productSummary,
                  wilayaLabel: order.wilayaLabel,
                  deliveryType: order.deliveryType,
                  totalAmount: order.totalAmount,
                })
                const dateLabel = order.createdAt
                  ? new Date(order.createdAt).toLocaleDateString('fr-DZ', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    })
                  : '—'

                return (
                  <tr key={String(order.id)}>
                    <td className={styles.mono}>
                      <a
                        href={`/admin/collections/orders/${order.id}`}
                        className={styles.refLink}
                      >
                        {order.orderRef}
                      </a>
                    </td>
                    <td>
                      <div>{order.customerName}</div>
                      <div className={styles.muted}>{order.phone}</div>
                    </td>
                    <td>
                      <div>{order.wilayaLabel}</div>
                      <div className={styles.muted}>
                        {order.deliveryType === 'stop-desk' ? 'Stop Desk' : 'À Domicile'}
                      </div>
                    </td>
                    <td>{order.productSummary}</td>
                    <td className={styles.mono}>{formatDZD(order.totalAmount, 'fr')}</td>
                    <td>
                      <select
                        className={styles.statusSelect}
                        value={order.status}
                        disabled={savingId === order.id}
                        aria-label={`Statut commande ${order.orderRef}`}
                        onChange={(e) => handleStatusChange(order.id, e.target.value)}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className={styles.mono}>{dateLabel}</td>
                    <td>
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.waButton}
                      >
                        WhatsApp
                      </a>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}
