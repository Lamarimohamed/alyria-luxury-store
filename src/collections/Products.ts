import type { CollectionConfig } from 'payload'
import { isPayloadAdmin, publicPublishedOnlyOrAdmin } from '../lib/access'
import { invalidateProductCaches, invalidateProductStockCaches } from '../lib/revalidation'

export const PRODUCT_CATEGORIES = [
  { label: 'Bottines', value: 'bottines' },
  { label: 'Bottes Hautes', value: 'bottes-hautes' },
  { label: 'Chelsea', value: 'chelsea' },
  { label: 'Sabots / Mules', value: 'sabots-mules' },
] as const

export const PRODUCT_MATERIALS = [
  { label: 'Cuir', value: 'cuir' },
  { label: 'Daim', value: 'daim' },
  { label: 'Cuir & Daim', value: 'cuir-daim' },
] as const

export const PRODUCT_BADGES = [
  { label: 'Aucun', value: 'none' },
  { label: 'Nouveau', value: 'nouveau' },
  { label: 'Édition Semelle Rouge', value: 'semelle-rouge' },
  { label: 'Édition Limitée', value: 'edition-limitee' },
] as const

export const EU_SIZES = ['36', '37', '38', '39', '40', '41'] as const

export const Products: CollectionConfig = {
  slug: 'products',
  orderable: true,
  labels: {
    singular: 'Produit',
    plural: 'Produits',
  },
  admin: {
    useAsTitle: 'name',
    group: 'Boutique ALYRIA',
    defaultColumns: ['name', 'category', 'price', 'material', 'featuredInHero', 'stock', '_status'],
  },
  access: {
    read: publicPublishedOnlyOrAdmin,
    create: isPayloadAdmin,
    update: isPayloadAdmin,
    delete: isPayloadAdmin,
  },
  versions: {
    drafts: true,
  },
  hooks: {
    afterChange: [
      ({ doc, previousDoc, req: { context } }) => {
        if (context.alyriaStockUpdate) {
          // Stock movement from an order (checkout Server Action or cancellation):
          // tag-only invalidation, no revalidatePath inside the Server Action.
          invalidateProductStockCaches([
            typeof doc?.slug === 'string' ? doc.slug : undefined,
          ])
        } else if (!context.disableRevalidate) {
          invalidateProductCaches(
            typeof doc?.slug === 'string' ? doc.slug : undefined,
            typeof previousDoc?.slug === 'string' ? previousDoc.slug : undefined,
          )
        }
        return doc
      },
    ],
    afterDelete: [
      ({ doc, req: { context } }) => {
        if (!context.disableRevalidate) {
          invalidateProductCaches(typeof doc?.slug === 'string' ? doc.slug : undefined)
        }
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: 'Nom du produit (FR)',
    },
    {
      name: 'slug',
      type: 'slug',
      useAsSlug: 'name',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'nameAr',
          type: 'text',
          label: 'Nom du produit (AR — العربية)',
        },
        {
          name: 'nameEn',
          type: 'text',
          label: 'Product Name (EN)',
        },
      ],
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      label: 'Catégorie',
      options: [...PRODUCT_CATEGORIES],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'price',
      type: 'number',
      required: true,
      min: 0,
      label: 'Prix (DA)',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'oldPrice',
      type: 'number',
      min: 0,
      label: 'Ancien Prix (DA, optionnel)',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'material',
      type: 'select',
      required: true,
      defaultValue: 'cuir',
      label: 'Matière',
      options: [...PRODUCT_MATERIALS],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'heelHeight',
      type: 'text',
      label: 'Hauteur de talon (ex: 7 cm)',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'badge',
      type: 'select',
      defaultValue: 'none',
      label: 'Badge éditorial',
      options: [...PRODUCT_BADGES],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'stock',
      type: 'number',
      required: true,
      defaultValue: 18,
      min: 0,
      label: 'Stock disponible',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'featuredInHero',
      type: 'checkbox',
      defaultValue: false,
      label: 'Mettre en avant dans le Hero',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      required: true,
      label: 'Description (FR)',
    },
    {
      name: 'descriptionAr',
      type: 'textarea',
      label: 'Description (AR — العربية)',
    },
    {
      name: 'descriptionEn',
      type: 'textarea',
      label: 'Description (EN)',
    },
    {
      name: 'images',
      type: 'array',
      required: true,
      minRows: 1,
      label: 'Galerie photos (glisser-déposer pour réordonner — la 1ère est la couverture)',
      fields: [
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          required: true,
          label: 'Photo studio (3:4 portrait recommandé)',
        },
        {
          name: 'alt',
          type: 'text',
          label: 'Texte alternatif (optionnel)',
        },
      ],
    },
    {
      name: 'colors',
      type: 'array',
      required: true,
      minRows: 1,
      label: 'Variantes de couleurs',
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'name',
              type: 'text',
              required: true,
              label: 'Couleur (FR)',
            },
            {
              name: 'nameAr',
              type: 'text',
              label: 'Couleur (AR)',
            },
            {
              name: 'nameEn',
              type: 'text',
              label: 'Color (EN)',
            },
            {
              name: 'hex',
              type: 'text',
              required: true,
              label: 'Code Hex (ex: #141414)',
              validate: (val: string | null | undefined) => {
                if (!val || !/^#[0-9A-Fa-f]{6}$/.test(val.trim())) {
                  return 'Veuillez saisir un code hexadécimal valide (ex: #141414)'
                }
                return true
              },
            },
          ],
        },
      ],
    },
    {
      name: 'sizes',
      type: 'array',
      required: true,
      minRows: 1,
      label: 'Pointures EU (36–41)',
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'size',
              type: 'select',
              required: true,
              label: 'Pointure',
              options: EU_SIZES.map((s) => ({ label: s, value: s })),
            },
            {
              name: 'inStock',
              type: 'checkbox',
              defaultValue: true,
              label: 'En stock',
            },
            {
              name: 'quantity',
              type: 'number',
              defaultValue: 5,
              min: 0,
              label: 'Quantité',
            },
          ],
        },
      ],
    },
  ],
  timestamps: true,
}
