'use strict'
const assert = require('node:assert/strict')
const { createSandboxPreference } = require('../backend/server/mercado-pago-sandbox')

const env = {
  MERCADO_PAGO_TEST_ACCESS_TOKEN: 'APP_USR-fixture-token-only',
  MERCADO_PAGO_TEST_SELLER_ID: '123456789'
}
const preferenceId = '123456789-5d40acd5-7a52-4000-99a9-cfd38036add5'
const checkoutUrl = 'https://sandbox.mercadopago.com.br/checkout/v1/redirect?pref_id=' + preferenceId
const now = Date.parse('2026-11-28T20:00:00Z')
const seller = { id: 123456789, site_id: 'MLB', tags: ['test_user'] }

function fixture({ account = seller, changePreference = value => value, http = 201 } = {}) {
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push({ url, options })
    if (url === 'https://api.mercadolibre.com/users/me') return Response.json(account)
    assert.equal(url, 'https://api.mercadopago.com/checkout/preferences')
    const input = JSON.parse(options.body)
    return Response.json(changePreference({
      id: preferenceId,
      collector_id: seller.id,
      external_reference: input.external_reference,
      items: input.items,
      sandbox_init_point: checkoutUrl,
      init_point: 'https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=' + preferenceId
    }), { status: http })
  }
  return { calls, fetchImpl }
}

;(async () => {
  const sandbox = fixture()
  const result = await createSandboxPreference({ env, now, fetchImpl: sandbox.fetchImpl })
  assert.equal(result.checkoutUrl, checkoutUrl)
  assert.equal(result.amountCents, 1)
  assert.equal(result.currency, 'BRL')
  assert.equal(result.preferenceId, preferenceId)
  assert.equal(sandbox.calls.length, 2)
  const preference = sandbox.calls[1].options
  const body = JSON.parse(preference.body)
  assert.equal(preference.method, 'POST')
  assert.equal(preference.headers['X-Idempotency-Key'], result.reference)
  assert.equal(body.items.length, 1)
  assert.equal(body.items[0].unit_price, 0.01)
  assert.equal(body.items[0].currency_id, 'BRL')
  assert.equal(body.items[0].quantity, 1)
  assert.equal(body.expires, true)
  assert.equal(body.notification_url, undefined)
  assert.equal(body.payer, undefined)

  const missing = fixture()
  await assert.rejects(() => createSandboxPreference({ env: {}, now, fetchImpl: missing.fetchImpl }), { code: 'MP_TEST_SETUP_REQUIRED' })
  assert.equal(missing.calls.length, 0)

  for (const account of [{ ...seller, tags: ['normal'] }, { ...seller, id: 987654321 }, { ...seller, site_id: 'MLA' }]) {
    const { calls, fetchImpl } = fixture({ account })
    await assert.rejects(() => createSandboxPreference({ env, now, fetchImpl }), { code: 'MP_TEST_SELLER_REQUIRED' })
    assert.equal(calls.length, 1)
  }

  for (const changePreference of [
    value => ({ ...value, collector_id: 987654321 }),
    value => ({ ...value, external_reference: 'outro' }),
    value => ({ ...value, items: [{ ...value.items[0], unit_price: 0.02 }] }),
    value => ({ ...value, sandbox_init_point: value.init_point }),
    value => ({ ...value, sandbox_init_point: checkoutUrl.replace('mercadopago.com.br', 'mercadopago.com.br.example.net') }),
    value => ({ ...value, sandbox_init_point: checkoutUrl + '&redirect=https://example.net' })
  ]) {
    await assert.rejects(() => createSandboxPreference({ env, now, fetchImpl: fixture({ changePreference }).fetchImpl }), { code: 'MP_TEST_PREFERENCE_INVALID' })
  }
  const refusal = fixture({ http: 400, changePreference: () => ({ message: env.MERCADO_PAGO_TEST_ACCESS_TOKEN }) })
  await assert.rejects(() => createSandboxPreference({ env, now, fetchImpl: refusal.fetchImpl }), err => err.code === 'MP_TEST_PROVIDER_ERROR' && !err.message.includes(env.MERCADO_PAGO_TEST_ACCESS_TOKEN))
  console.log('Mercado Pago: valor fixo de um centavo, vendedor de teste, vínculo da preferência e destino exclusivo do sandbox validados com fixtures.')
})().catch(error => { console.error(error); process.exitCode = 1 })
