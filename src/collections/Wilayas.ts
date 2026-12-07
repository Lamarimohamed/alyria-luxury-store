import type { CollectionConfig } from 'payload'
import { isPayloadAdmin } from '../lib/access'
import { invalidateWilayaCaches } from '../lib/revalidation'

export const Wilayas: CollectionConfig = {
  slug: 'wilayas',
  labels: {
    singular: 'Wilaya',
    plural: 'Tarifs 58 Wilayas',
  },
  admin: {
    useAsTitle: 'displayLabel',
    group: 'Logistique & Commandes',
    defaultColumns: ['code', 'name', 'nameAr', 'stopDeskFee', 'homeDeliveryFee', 'active'],
  },
  access: {
    read: () => true,
    create: isPayloadAdmin,
    update: isPayloadAdmin,
    delete: isPayloadAdmin,
  },
  versions: false,
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data && data.code && data.name) {
          data.displayLabel = `${String(data.code).padStart(2, '0')} - ${data.name}`
        }
        return data
      },
    ],
    afterChange: [
      ({ doc, req: { context } }) => {
        if (!context.disableRevalidate) {
          invalidateWilayaCaches()
        }
        return doc
      },
    ],
    afterDelete: [
      ({ doc, req: { context } }) => {
        if (!context.disableRevalidate) {
          invalidateWilayaCaches()
        }
        return doc
      },
    ],
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'code',
          type: 'text',
          required: true,
          unique: true,
          index: true,
          label: 'Code (01–58)',
        },
        {
          name: 'name',
          type: 'text',
          required: true,
          label: 'Wilaya (FR)',
        },
        {
          name: 'nameAr',
          type: 'text',
          required: true,
          label: 'الولاية (AR)',
        },
      ],
    },
    {
      name: 'displayLabel',
      type: 'text',
      required: true,
      admin: {
        readOnly: true,
        hidden: true,
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'stopDeskFee',
          type: 'number',
          required: true,
          min: 0,
          label: 'Tarif Stop Desk / Bureau (DA)',
        },
        {
          name: 'homeDeliveryFee',
          type: 'number',
          required: true,
          min: 0,
          label: 'Tarif À Domicile (DA)',
        },
      ],
    },
    {
      name: 'active',
      type: 'checkbox',
      defaultValue: true,
      label: 'Livraison disponible',
      admin: {
        position: 'sidebar',
      },
    },
  ],
}
