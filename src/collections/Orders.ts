import crypto from 'crypto'
import type { CollectionConfig } from 'payload'
import { isAdminFieldAccess, isPayloadAdmin } from '../lib/access'
import { isValidAlgerianMobile, normalizeAlgerianPhone } from '../lib/format'
import { applyStockMovement, validateOrderLines } from '../lib/inventory'
import {
  ORDER_SOURCE_OPTIONS,
  OrderRuleError,
  normalizeOrderSource,
  readCheckoutContext,
} from '../lib/order-rules'
import { invalidateProductCaches } from '../lib/revalidation'

export const ORDER_STATUS_OPTIONS = [
  { label: 'Nouvelle', value: 'nouvelle' },
  { label: 'Confirmée', value: 'confirmee' },
  { label: 'Expédiée', value: 'expediee' },
  { label: 'Livrée', value: 'livree' },
  { label: 'Annulée', value: 'annulee' },
] as const

export const DELIVERY_TYPE_OPTIONS = [
  { label: 'Stop Desk (Bureau)', value: 'stop-desk' },
  { label: 'À Domicile', value: 'domicile' },
] as const

function generateOrderRef(): string {
  const now = new Date()
  const y = now.getFullYear().toString().slice(-2)
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase()
  return `ALY-${y}${m}${d}-${rand}`
}

function relationId(value: unknown): string | null {
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    return id === undefined || id === null ? null : String(id)
  }
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  return null
}

/** Stable signature of the ordered lines, used to detect real item edits on update. */
function itemsSignature(items: unknown): string {
  if (!Array.isArray(items)) return ''
  return JSON.stringify(
    items.map((raw) => {
      const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
      return [
        relationId(item.product),
        String(item.color ?? ''),
        String(item.size ?? ''),
        Number(item.quantity ?? 1),
      ]
    }),
  )
}

export const Orders: CollectionConfig = {
  slug: 'orders',
  labels: {
    singular: 'Commande COD',
    plural: 'Commandes COD',
  },
  admin: {
    useAsTitle: 'orderRef',
    group: 'Logistique & Commandes',
    defaultColumns: [
      'orderRef',
      'customerName',
      'phone',
      'wilayaLabel',
      'deliveryType',
      'productSummary',
      'totalAmount',
      'source',
      'status',
      'createdAt',
    ],
  },
  access: {
    // Anonymous customers can only create orders through the storefront checkout
    // Server Action, which sets a server-only Local API context marker after its
    // honeypot / timing / rate-limit checks. Direct REST/GraphQL creates are
    // therefore admin-only. Reads, updates, and deletes are admin-only.
    create: ({ req }) =>
      req.user?.collection === 'admins' || readCheckoutContext(req.context) !== null,
    read: isPayloadAdmin,
    update: isPayloadAdmin,
    delete: isPayloadAdmin,
  },
  versions: false,
  hooks: {
    beforeValidate: [
      ({ data, operation }) => {
        if (!data) return data
        if (typeof data.phone === 'string') {
          data.phone = normalizeAlgerianPhone(data.phone)
        }
        if (typeof data.customerName === 'string') {
          data.customerName = data.customerName.trim()
        }
        if (typeof data.commune === 'string') {
          data.commune = data.commune.trim()
        }
        if (operation === 'create' && !data.orderRef) {
          data.orderRef = generateOrderRef()
        }
        return data
      },
    ],
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        if (!data) return data
        const isAdmin = req.user?.collection === 'admins'
        const checkout = readCheckoutContext(req.context)

        if (operation === 'create') {
          if (!data.orderRef) {
            data.orderRef = generateOrderRef()
          }
          if (!isAdmin || !data.status) {
            data.status = 'nouvelle'
          }
          if (isAdmin && !checkout) {
            data.source = normalizeOrderSource(data.source)
            data.ipHash = null
          } else {
            data.source = checkout?.source ?? 'direct'
            data.ipHash = checkout?.ipHash ?? null
          }
          // Stock is decremented in afterChange (same transaction) for every new order.
          data.stockDecremented = true
          data.stockRestored = false
        } else {
          // Server-owned inventory flags can never be changed from the outside.
          data.stockDecremented = Boolean(originalDoc?.stockDecremented)
          data.stockRestored = Boolean(originalDoc?.stockRestored)
          data.ipHash = originalDoc?.ipHash ?? null

          const nextStatus = data.status ?? originalDoc?.status
          if (
            nextStatus === 'annulee' &&
            originalDoc?.status !== 'annulee' &&
            originalDoc?.stockDecremented &&
            !originalDoc?.stockRestored
          ) {
            // Restock happens in afterChange; the flag prevents double restock.
            data.stockRestored = true
          }
        }

        const itemsChanged =
          operation === 'create' ||
          (Array.isArray(data.items) && itemsSignature(data.items) !== itemsSignature(originalDoc?.items))
        const wilayaChanged =
          operation === 'create' ||
          (data.wilaya !== undefined && relationId(data.wilaya) !== relationId(originalDoc?.wilaya))
        const deliveryChanged =
          operation === 'create' ||
          (data.deliveryType !== undefined && data.deliveryType !== originalDoc?.deliveryType)

        let subtotal = Number(originalDoc?.subtotal ?? 0)

        if (itemsChanged) {
          if (!Array.isArray(data.items) || data.items.length === 0) {
            throw new OrderRuleError('PRODUCT_NOT_FOUND')
          }
          const lines = await validateOrderLines(req, data.items, {
            // Only new orders reserve stock; editing an existing order's lines
            // re-validates options/prices but does not move stock.
            checkStock: operation === 'create',
          })
          data.items = lines.map((line, index) => {
            const original = data.items[index] as Record<string, unknown> | undefined
            return {
              ...(original?.id ? { id: original.id } : {}),
              product: line.product,
              productName: line.productName,
              color: line.color,
              size: line.size,
              quantity: line.quantity,
              unitPrice: line.unitPrice,
            }
          })
          subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0)
          data.productSummary = lines
            .map((line) => {
              const qtySuffix = line.quantity > 1 ? ` ×${line.quantity}` : ''
              return `${line.productName} (${line.color}, T.${line.size}${qtySuffix})`
            })
            .join(' + ')
          data.subtotal = subtotal
        }

        if (itemsChanged || wilayaChanged || deliveryChanged) {
          const wilayaId = relationId(data.wilaya ?? originalDoc?.wilaya)
          if (!wilayaId) {
            throw new OrderRuleError('WILAYA_INVALID')
          }
          let wilayaDoc: Record<string, unknown> | null = null
          try {
            wilayaDoc = (await req.payload.findByID({
              collection: 'wilayas',
              id: wilayaId,
              depth: 0,
              overrideAccess: true,
              disableErrors: true,
              req,
            })) as Record<string, unknown> | null
          } catch {
            wilayaDoc = null
          }
          if (!wilayaDoc) {
            throw new OrderRuleError('WILAYA_INVALID')
          }
          if (wilayaDoc.active === false && (operation === 'create' || wilayaChanged)) {
            throw new OrderRuleError('WILAYA_UNAVAILABLE')
          }

          const deliveryType = data.deliveryType ?? originalDoc?.deliveryType
          const deliveryFee =
            deliveryType === 'stop-desk'
              ? Number(wilayaDoc.stopDeskFee ?? 0)
              : Number(wilayaDoc.homeDeliveryFee ?? 0)

          data.wilayaLabel =
            (typeof wilayaDoc.displayLabel === 'string' && wilayaDoc.displayLabel) ||
            `${String(wilayaDoc.code).padStart(2, '0')} - ${String(wilayaDoc.name ?? '')}`
          data.deliveryFee = deliveryFee
          data.totalAmount = subtotal + deliveryFee
        }

        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        if (operation === 'create' && doc.stockDecremented) {
          // Runs inside the order's transaction: if stock became insufficient
          // since validation, this throws and the order is rolled back.
          await applyStockMovement(req, Array.isArray(doc.items) ? doc.items : [], -1)
        } else if (operation === 'update' && doc.stockRestored && !previousDoc?.stockRestored) {
          const slugs = await applyStockMovement(
            req,
            Array.isArray(doc.items) ? doc.items : [],
            1,
          )
          // Admin save (not a storefront transition): also refresh product routes.
          for (const slug of slugs) invalidateProductCaches(slug)
        }
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'orderRef',
      type: 'text',
      unique: true,
      index: true,
      label: 'Référence Commande',
      admin: {
        readOnly: true,
        position: 'sidebar',
      },
      access: {
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'nouvelle',
      label: 'Statut',
      options: [...ORDER_STATUS_OPTIONS],
      admin: {
        position: 'sidebar',
        description:
          'Passer en « Annulée » remet automatiquement les pointures commandées en stock (une seule fois).',
      },
      access: {
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
    {
      name: 'whatsappConfirm',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: {
          Field: '@/components/admin/OrderWhatsAppField#OrderWhatsAppField',
        },
      },
    },
    {
      name: 'source',
      type: 'select',
      defaultValue: 'direct',
      label: 'Source (utm_source)',
      options: [...ORDER_SOURCE_OPTIONS],
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Capturée automatiquement depuis le lien publicitaire Instagram / Facebook.',
      },
      access: {
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
    {
      name: 'stockDecremented',
      type: 'checkbox',
      defaultValue: false,
      label: 'Stock déduit à la commande',
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
      access: {
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
    {
      name: 'stockRestored',
      type: 'checkbox',
      defaultValue: false,
      label: 'Stock restauré (annulation)',
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
      access: {
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'customerName',
          type: 'text',
          required: true,
          label: 'Nom complet',
        },
        {
          name: 'phone',
          type: 'text',
          required: true,
          index: true,
          label: 'Téléphone (05 / 06 / 07)',
          validate: (val: string | null | undefined) => {
            if (!val || !isValidAlgerianMobile(val)) {
              return 'Numéro algérien invalide (doit commencer par 05, 06 ou 07 et contenir 10 chiffres)'
            }
            return true
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'wilaya',
          type: 'relationship',
          relationTo: 'wilayas',
          required: true,
          label: 'Wilaya',
        },
        {
          name: 'deliveryType',
          type: 'select',
          required: true,
          defaultValue: 'domicile',
          label: 'Mode de livraison',
          options: [...DELIVERY_TYPE_OPTIONS],
        },
      ],
    },
    {
      name: 'commune',
      type: 'text',
      required: true,
      label: 'Commune / Adresse exacte',
    },
    {
      name: 'items',
      type: 'array',
      required: true,
      minRows: 1,
      label: 'Articles commandés',
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'product',
              type: 'relationship',
              relationTo: 'products',
              required: true,
              label: 'Produit',
            },
            {
              name: 'color',
              type: 'text',
              required: true,
              label: 'Couleur',
            },
            {
              name: 'size',
              type: 'text',
              required: true,
              label: 'Pointure',
            },
            {
              name: 'quantity',
              type: 'number',
              required: true,
              min: 1,
              max: 10,
              defaultValue: 1,
              label: 'Quantité',
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'productName',
              type: 'text',
              label: 'Nom archivé',
              admin: { readOnly: true },
            },
            {
              name: 'unitPrice',
              type: 'number',
              label: 'Prix unitaire (DA)',
              admin: { readOnly: true },
            },
          ],
        },
      ],
    },
    {
      name: 'wilayaLabel',
      type: 'text',
      label: 'Wilaya',
      admin: { readOnly: true },
    },
    {
      name: 'productSummary',
      type: 'text',
      label: 'Résumé articles',
      admin: { readOnly: true },
    },
    {
      name: 'subtotal',
      type: 'number',
      label: 'Sous-total (DA)',
      admin: {
        readOnly: true,
        position: 'sidebar',
      },
      access: {
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
    {
      name: 'deliveryFee',
      type: 'number',
      label: 'Frais de livraison (DA)',
      admin: {
        readOnly: true,
        position: 'sidebar',
      },
      access: {
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
    {
      name: 'totalAmount',
      type: 'number',
      label: 'Total COD (DA)',
      admin: {
        readOnly: true,
        position: 'sidebar',
      },
      access: {
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
    {
      name: 'customerNote',
      type: 'textarea',
      label: 'Note de la cliente (optionnel)',
    },
    {
      name: 'internalNotes',
      type: 'textarea',
      label: 'Notes internes (Admin uniquement)',
      access: {
        read: isAdminFieldAccess,
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
    {
      // Salted SHA-256 of the client IP, used only for checkout rate limiting.
      name: 'ipHash',
      type: 'text',
      index: true,
      admin: {
        hidden: true,
      },
      access: {
        read: isAdminFieldAccess,
        create: isAdminFieldAccess,
        update: isAdminFieldAccess,
      },
    },
  ],
  timestamps: true,
}
