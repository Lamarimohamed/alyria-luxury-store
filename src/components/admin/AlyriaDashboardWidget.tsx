import React from 'react'
import type { WidgetServerProps } from 'payload'
import { AlyriaDashboardClient, type AdminOrderRow } from './AlyriaDashboardClient'

export async function AlyriaDashboardWidget({ req }: WidgetServerProps) {
  const { payload, user } = req

  if (!user || user.collection !== 'admins') {
    return null
  }

  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)

  const [allOrdersRes, todayCountRes, pendingCountRes, activeProductsRes] =
    await Promise.all([
      payload.find({
        collection: 'orders',
        overrideAccess: false,
        user,
        sort: '-createdAt',
        limit: 50,
        depth: 0,
      }),
      payload.count({
        collection: 'orders',
        overrideAccess: false,
        user,
        where: {
          createdAt: { greater_than_equal: startOfToday.toISOString() },
        },
      }),
      payload.count({
        collection: 'orders',
        overrideAccess: false,
        user,
        where: {
          status: { equals: 'nouvelle' },
        },
      }),
      payload.count({
        collection: 'products',
        overrideAccess: false,
        user,
        where: {
          _status: { equals: 'published' },
        },
      }),
    ])

  const totalRevenue = allOrdersRes.docs.reduce((sum, doc) => {
    if (doc.status === 'annulee') return sum
    return sum + Number(doc.totalAmount ?? 0)
  }, 0)

  const initialOrders: AdminOrderRow[] = allOrdersRes.docs.slice(0, 15).map((doc) => ({
    id: doc.id,
    orderRef: String(doc.orderRef ?? ''),
    customerName: String(doc.customerName ?? ''),
    phone: String(doc.phone ?? ''),
    wilayaLabel: String(doc.wilayaLabel ?? ''),
    deliveryType: String(doc.deliveryType ?? 'domicile'),
    productSummary: String(doc.productSummary ?? ''),
    totalAmount: Number(doc.totalAmount ?? 0),
    status: String(doc.status ?? 'nouvelle'),
    createdAt: String(doc.createdAt ?? ''),
  }))

  return (
    <AlyriaDashboardClient
      kpis={{
        ordersToday: todayCountRes.totalDocs,
        pendingConfirmation: pendingCountRes.totalDocs,
        totalRevenue,
        activeProducts: activeProductsRes.totalDocs,
      }}
      initialOrders={initialOrders}
    />
  )
}
