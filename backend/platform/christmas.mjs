// O catálogo continua com o preço integral. A oferta vale para novos pedidos.
const start = Date.parse('2026-12-17T00:00:00-03:00')
const end = Date.parse('2027-01-01T00:00:00-03:00')

export function christmasOffer(now, settings) {
  if (settings?.provider !== 'mercado_pago' || settings.test || settings.amountCents !== 49900 ||
      !Number.isFinite(now) || now < start || now >= end) return null
  return {
    code: 'NATAL10', discountPercent: 10, regularPriceCents: settings.amountCents,
    priceCents: Math.round(settings.amountCents * 90 / 100), expiresAt: end
  }
}
