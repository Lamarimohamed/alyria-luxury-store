import { NextResponse } from 'next/server'
import { getPayloadClient } from '@/lib/payload'
import type { Order } from '@/payload-types'

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ')
  if (str.includes('"') || str.includes(',') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

const EXPORT_PAGE_SIZE = 200
const MAX_EXPORT_PAGES = 500

export async function GET(request: Request) {
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: request.headers })

  if (!user || user.collection !== 'admins') {
    return NextResponse.json({ error: 'Accès non autorisé.' }, { status: 401 })
  }

  const allOrders: Order[] = []
  let page = 1
  let hasNextPage = true

  while (hasNextPage && page <= MAX_EXPORT_PAGES) {
    const result = await payload.find({
      collection: 'orders',
      overrideAccess: false,
      user,
      sort: '-createdAt',
      limit: EXPORT_PAGE_SIZE,
      page,
      depth: 0,
    })

    allOrders.push(...result.docs)
    hasNextPage = Boolean(result.hasNextPage)
    page += 1
  }

  const headers = [
    'Référence',
    'Date',
    'Statut',
    'Source',
    'Nom Complet',
    'Téléphone',
    'Wilaya',
    'Commune / Adresse',
    'Mode Livraison',
    'Articles',
    'Sous-total (DA)',
    'Livraison (DA)',
    'Total COD (DA)',
    'Note Cliente',
  ]

  const rows = allOrders.map((order) => {
    const record = order as Order & { source?: string | null }
    return [
      order.orderRef,
      order.createdAt ? new Date(order.createdAt).toISOString() : '',
      order.status,
      record.source ?? 'direct',
      order.customerName,
      order.phone,
      order.wilayaLabel,
      order.commune,
      order.deliveryType === 'stop-desk' ? 'Stop Desk' : 'À Domicile',
      order.productSummary,
      order.subtotal ?? 0,
      order.deliveryFee ?? 0,
      order.totalAmount ?? 0,
      order.customerNote ?? '',
    ]
  })

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n')

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="alyria-commandes-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
