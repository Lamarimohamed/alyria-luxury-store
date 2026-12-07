'use client'

import React from 'react'
import { useFormFields } from '@payloadcms/ui'
import { buildOrderConfirmationWhatsAppUrl } from '@/lib/format'
import styles from './AlyriaAdmin.module.css'

export function OrderWhatsAppField() {
  const customerName = useFormFields(([fields]) => String(fields.customerName?.value ?? ''))
  const phone = useFormFields(([fields]) => String(fields.phone?.value ?? ''))
  const orderRef = useFormFields(([fields]) => String(fields.orderRef?.value ?? ''))
  const productSummary = useFormFields(([fields]) =>
    String(fields.productSummary?.value ?? ''),
  )
  const wilayaLabel = useFormFields(([fields]) => String(fields.wilayaLabel?.value ?? ''))
  const deliveryType = useFormFields(([fields]) =>
    String(fields.deliveryType?.value ?? 'domicile'),
  )
  const totalAmount = useFormFields(([fields]) => Number(fields.totalAmount?.value ?? 0))

  if (!phone) {
    return null
  }

  const waUrl = buildOrderConfirmationWhatsAppUrl({
    customerPhone: phone,
    customerName: customerName || 'Madame',
    orderRef: orderRef || 'ALYRIA',
    productSummary: productSummary || 'Votre commande ALYRIA',
    wilayaLabel: wilayaLabel || 'Algérie',
    deliveryType,
    totalAmount,
  })

  return (
    <div className={styles.sidebarBox}>
      <p className={styles.sidebarTitle}>Confirmation Rapide</p>
      <p className={styles.sidebarDesc}>
        Ouvrir WhatsApp avec le numéro de la cliente et le message de confirmation pré-rempli.
      </p>
      <a href={waUrl} target="_blank" rel="noreferrer" className={styles.btnPrimary}>
        Confirmer via WhatsApp
      </a>
    </div>
  )
}
