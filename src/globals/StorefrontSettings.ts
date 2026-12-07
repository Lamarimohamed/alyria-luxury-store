import type { GlobalConfig } from 'payload'
import { isPayloadAdmin } from '../lib/access'
import { invalidateStorefrontSettingsCaches } from '../lib/revalidation'

export const StorefrontSettings: GlobalConfig = {
  slug: 'storefront-settings',
  label: 'Paramètres Boutique',
  admin: {
    group: 'Boutique ALYRIA',
  },
  access: {
    read: () => true,
    update: isPayloadAdmin,
  },
  hooks: {
    afterChange: [
      ({ doc, req: { context } }) => {
        if (!context.disableRevalidate) {
          invalidateStorefrontSettingsCaches()
        }
        return doc
      },
    ],
  },
  fields: [
    {
      type: 'collapsible',
      label: 'Barre d’annonce (Haut de page)',
      admin: { initCollapsed: false },
      fields: [
        {
          name: 'announcementFr',
          type: 'text',
          required: true,
          defaultValue: 'Livraison disponible 58 Wilayas • Paiement à la livraison',
          label: 'Texte barre d’annonce (FR)',
        },
        {
          name: 'announcementAr',
          type: 'text',
          defaultValue: 'التوصيل متوفر لـ 58 ولاية • الدفع عند الاستلام',
          label: 'Texte barre d’annonce (AR — العربية)',
        },
        {
          name: 'announcementEn',
          type: 'text',
          defaultValue: 'Delivery available across all 58 Wilayas • Cash on Delivery',
          label: 'Announcement bar text (EN)',
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Identité & Bannière Hero',
      admin: { initCollapsed: false },
      fields: [
        {
          name: 'brandLogo',
          type: 'upload',
          relationTo: 'media',
          label: 'Logo ALYRIA (PNG transparent, optionnel)',
        },
        {
          name: 'heroImage',
          type: 'upload',
          relationTo: 'media',
          label: 'Photo éditoriale Hero',
        },
        {
          type: 'row',
          fields: [
            {
              name: 'heroEyebrowFr',
              type: 'text',
              defaultValue: 'COLLECTION AUTOMNE — HIVER',
              label: 'Surtitre Hero (FR)',
            },
            {
              name: 'heroEyebrowAr',
              type: 'text',
              defaultValue: 'تشكيلة الخريف والشتاء',
              label: 'Surtitre Hero (AR)',
            },
            {
              name: 'heroEyebrowEn',
              type: 'text',
              defaultValue: 'AUTUMN — WINTER EDIT',
              label: 'Hero Eyebrow (EN)',
            },
          ],
        },
        {
          name: 'heroHeadlineFr',
          type: 'text',
          required: true,
          defaultValue: "L'Élégance à Chaque Pas",
          label: 'Titre principal Hero (FR)',
        },
        {
          name: 'heroHeadlineAr',
          type: 'text',
          defaultValue: 'الأناقة في كل خطوة',
          label: 'Titre principal Hero (AR)',
        },
        {
          name: 'heroHeadlineEn',
          type: 'text',
          defaultValue: 'Quiet Elegance in Every Step',
          label: 'Hero Headline (EN)',
        },
        {
          name: 'heroSubheadlineFr',
          type: 'textarea',
          defaultValue:
            'Bottines en cuir lisse, daim velouté et finitions dorées — des silhouettes intemporelles livrées dans les 58 wilayas.',
          label: 'Sous-titre Hero (FR)',
        },
        {
          name: 'heroSubheadlineAr',
          type: 'textarea',
          defaultValue:
            'أحذية نسائية راقية من الجلد والشمواه الفاخر بتفاصيل ذهبية ناعمة — توصيل سريع إلى 58 ولاية.',
          label: 'Sous-titre Hero (AR)',
        },
        {
          name: 'heroSubheadlineEn',
          type: 'textarea',
          defaultValue:
            'Sculpted calfskin boots, velvety suede mules, and brushed gold hardware — delivered across all 58 Algerian Wilayas.',
          label: 'Hero Subheadline (EN)',
        },
        {
          type: 'row',
          fields: [
            {
              name: 'heroCtaFr',
              type: 'text',
              defaultValue: 'Découvrir la Collection',
              label: 'Bouton CTA (FR)',
            },
            {
              name: 'heroCtaAr',
              type: 'text',
              defaultValue: 'اكتشفي التشكيلة',
              label: 'Bouton CTA (AR)',
            },
            {
              name: 'heroCtaEn',
              type: 'text',
              defaultValue: 'Explore the Collection',
              label: 'Hero CTA (EN)',
            },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Contact & Réseaux Sociaux',
      admin: { initCollapsed: false },
      fields: [
        {
          name: 'whatsappNumber',
          type: 'text',
          required: true,
          defaultValue: '213550123456',
          label: 'Numéro WhatsApp (format international sans +, ex: 213550123456)',
        },
        {
          name: 'instagramUrl',
          type: 'text',
          required: true,
          defaultValue: 'https://www.instagram.com/alyria.world/',
          label: 'URL Instagram',
        },
        {
          name: 'contactEmail',
          type: 'text',
          defaultValue: 'contact@alyria.world',
          label: 'Email de contact',
        },
        {
          name: 'metaPixelId',
          type: 'text',
          label: 'Meta Pixel ID (Instagram / Facebook Ads, optionnel)',
          admin: {
            description:
              'Identifiant numérique du Pixel Meta (ex : 123456789012345). Laissez vide pour désactiver le suivi.',
          },
          validate: (val: string | null | undefined) => {
            if (!val || !val.trim()) return true
            if (!/^\d{5,20}$/.test(val.trim())) {
              return 'Le Meta Pixel ID doit contenir uniquement des chiffres (5 à 20 caractères).'
            }
            return true
          },
        },
      ],
    },
  ],
}
