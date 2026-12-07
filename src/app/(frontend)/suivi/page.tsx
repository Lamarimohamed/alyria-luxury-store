import React from 'react'
import type { Metadata } from 'next'
import { StorefrontShell } from '@/components/storefront/StorefrontShell'
import { SuiviClient } from '@/components/storefront/SuiviClient'
import { getCachedStorefrontSettings, getCachedWilayas } from '@/lib/storefront-data'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'Suivi de Commande & Contact — ALYRIA',
  description:
    'Suivez votre commande ALYRIA en temps réel ou contactez notre service client en Algérie.',
}

export default async function SuiviPage() {
  const [settings, wilayas] = await Promise.all([
    getCachedStorefrontSettings(),
    getCachedWilayas(),
  ])

  return (
    <StorefrontShell settings={settings} wilayas={wilayas}>
      <SuiviClient settings={settings} />
    </StorefrontShell>
  )
}
