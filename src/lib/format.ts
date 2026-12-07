export function formatDZD(amount: number, locale: 'fr' | 'ar' | 'en' = 'fr'): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0)
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  if (locale === 'ar') {
    return `${formatted} دج`
  }
  if (locale === 'en') {
    return `${formatted} DZD`
  }
  return `${formatted} DA`
}

export function normalizeAlgerianPhone(raw: string): string {
  const digits = raw.replace(/[\s\-().]/g, '')
  if (digits.startsWith('+213') && digits.length === 13) {
    return `0${digits.slice(4)}`
  }
  if (digits.startsWith('00213') && digits.length === 14) {
    return `0${digits.slice(5)}`
  }
  if (digits.startsWith('213') && digits.length === 12) {
    return `0${digits.slice(3)}`
  }
  return digits
}

export function isValidAlgerianMobile(raw: string): boolean {
  const normalized = normalizeAlgerianPhone(raw)
  return /^0[567]\d{8}$/.test(normalized)
}

export function toWhatsAppInternational(raw: string): string {
  const cleaned = raw.replace(/[^\d]/g, '')
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    return `213${cleaned.slice(1)}`
  }
  if (cleaned.startsWith('00213')) {
    return cleaned.slice(2)
  }
  return cleaned
}

export function buildProductWhatsAppUrl(params: {
  whatsappNumber: string
  productName: string
  color: string
  size: string
  price: number
  quantity?: number
  wilaya?: string
  deliveryType?: 'stop-desk' | 'domicile'
}): string {
  const phone = toWhatsAppInternational(params.whatsappNumber)
  const qty = params.quantity ?? 1
  const lines = [
    'Bonjour ALYRIA,',
    'Je souhaite commander :',
    `- Modèle : ${params.productName}`,
    `- Couleur : ${params.color}`,
    `- Pointure : ${params.size}`,
    `- Quantité : ${qty}`,
    `- Prix : ${formatDZD(params.price * qty, 'fr')}`,
  ]
  if (params.wilaya) {
    lines.push(`- Wilaya : ${params.wilaya}`)
  }
  if (params.deliveryType) {
    lines.push(
      `- Livraison : ${params.deliveryType === 'stop-desk' ? 'Stop Desk (Bureau)' : 'À Domicile'}`,
    )
  }
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`
}

export function buildOrderConfirmationWhatsAppUrl(params: {
  customerPhone: string
  customerName: string
  orderRef: string
  productSummary: string
  wilayaLabel: string
  deliveryType: string
  totalAmount: number
}): string {
  const phone = toWhatsAppInternational(params.customerPhone)
  const deliveryText =
    params.deliveryType === 'stop-desk' ? 'Stop Desk (Bureau)' : 'À Domicile'
  const message = [
    `Bonjour ${params.customerName},`,
    `Merci pour votre commande chez ALYRIA (${params.orderRef}).`,
    `Récapitulatif : ${params.productSummary}`,
    `Livraison : ${deliveryText} — ${params.wilayaLabel}`,
    `Total à payer à la livraison : ${formatDZD(params.totalAmount, 'fr')}`,
    'Pouvez-vous nous confirmer votre commande pour lancer l’expédition ?',
  ].join('\n')
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}
