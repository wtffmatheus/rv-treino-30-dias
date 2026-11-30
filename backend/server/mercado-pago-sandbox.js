'use strict'

const { randomUUID } = require('node:crypto')

const AMOUNT_CENTS = 1
const CURRENCY = 'BRL'
const PRODUCT_ID = 'rv30-cadastro-teste'
const CHECKOUT_ORIGIN = 'https://www.mercadopago.com.br'
const PREFERENCE_PATH = /^\/(?:ml[a-z]\/)?checkout\/(?:v1\/redirect|pay|start)\/?$/

function fail(code, message) {
  throw Object.assign(new Error(message), { code })
}

function testSettings(env) {
  const token = env.MERCADO_PAGO_TEST_ACCESS_TOKEN?.trim()
  const sellerId = env.MERCADO_PAGO_TEST_SELLER_ID?.trim()
  if (!token || !/^(APP_USR|TEST)-[A-Za-z0-9-]{16,}$/.test(token) || !/^\d{1,20}$/.test(sellerId ?? '')) {
    fail('MP_TEST_SETUP_REQUIRED', 'Configure o Access Token de teste e o ID do vendedor de teste do Mercado Pago.')
  }
  return { token, sellerId }
}

async function requestProvider(fetchImpl, token, url, options = {}) {
  let response
  try {
    response = await fetchImpl(url, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: { Authorization: 'Bearer ' + token, ...options.headers }
    })
  } catch {
    fail('MP_TEST_PROVIDER_ERROR', 'O Mercado Pago não respondeu ao teste.')
  }
  if (!response.ok) fail('MP_TEST_PROVIDER_ERROR', 'O Mercado Pago recusou a solicitação de teste (HTTP ' + response.status + ').')
  const data = await response.json().catch(() => null)
  if (!data || typeof data !== 'object') fail('MP_TEST_PROVIDER_ERROR', 'O Mercado Pago retornou uma resposta inválida.')
  return data
}

function validatePreference(preference, sellerId, reference) {
  const [item] = Array.isArray(preference.items) ? preference.items : []
  const id = typeof preference.id === 'string' ? preference.id : ''
  let checkout
  try { checkout = new URL(preference.init_point) } catch {}
  if (!/^[A-Za-z0-9_-]{8,140}$/.test(id) ||
      String(preference.collector_id) !== sellerId ||
      preference.external_reference !== reference ||
      preference.live_mode === true ||
      preference.items?.length !== 1 ||
      item?.id !== PRODUCT_ID || item?.currency_id !== CURRENCY ||
      item?.quantity !== 1 || Number(item?.unit_price) !== AMOUNT_CENTS / 100 ||
      !checkout || checkout.origin !== CHECKOUT_ORIGIN ||
      checkout.port || checkout.username || checkout.password || checkout.hash ||
      !PREFERENCE_PATH.test(checkout.pathname) || checkout.searchParams.size !== 1 ||
      checkout.searchParams.get('pref_id') !== id) {
    fail('MP_TEST_PREFERENCE_INVALID', 'A preferência recebida não corresponde ao cadastro de teste de R$ 0,01.')
  }
  return { preferenceId: id, checkoutUrl: checkout.href }
}

async function createSandboxPreference({ env, now = Date.now(), fetchImpl = fetch }) {
  const { token, sellerId } = testSettings(env)
  const account = await requestProvider(fetchImpl, token, 'https://api.mercadolibre.com/users/me')
  // Credenciais de teste e de produção do Checkout Pro podem compartilhar o prefixo APP_USR.
  const testAccount = (Array.isArray(account.tags) && account.tags.includes('test_user')) ||
    (typeof account.email === 'string' && /^[a-z0-9_]+@testuser\.com$/i.test(account.email))
  if (String(account.id) !== sellerId || account.site_id !== 'MLB' || !testAccount) {
    fail('MP_TEST_SELLER_REQUIRED', 'A credencial precisa pertencer ao vendedor de teste brasileiro indicado no painel.')
  }

  const reference = randomUUID()
  const expiresAt = new Date(now + 3600000).toISOString()
  const preference = await requestProvider(fetchImpl, token, 'https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': reference },
    body: JSON.stringify({
      items: [{ id: PRODUCT_ID, title: 'RV Treino 30 Dias — cadastro de teste', quantity: 1, currency_id: CURRENCY, unit_price: AMOUNT_CENTS / 100 }],
      external_reference: reference,
      expires: true,
      expiration_date_to: expiresAt
    })
  })
  // O Checkout Pro usa init_point mesmo quando a preferência pertence ao vendedor de teste.
  return { reference, amountCents: AMOUNT_CENTS, currency: CURRENCY, expiresAt, ...validatePreference(preference, sellerId, reference) }
}

module.exports = { createSandboxPreference }
