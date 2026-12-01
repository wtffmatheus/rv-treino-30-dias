'use strict'
// Aceite eletrônico em D1 local (Miniflare): validação, evidência, separação do marketing e idempotência.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { Miniflare, convertV4MiniflareOptions } = require('miniflare')
const registry = require('../assets/js/legal-documents.js')
const root = path.resolve(__dirname, '..')
const schemas = ['backend/qa/schema.sql', 'backend/platform/legal-schema.sql']

async function expectFail(promiseOrFn, status, code) {
  try { await (typeof promiseOrFn === 'function' ? promiseOrFn() : promiseOrFn) } catch (error) {
    assert.equal(error.status, status, `status esperado ${status}, recebido ${error.status} (${error.code})`)
    assert.equal(error.code, code)
    return
  }
  assert.fail(`esperava ${code}`)
}

async function run() {
  const legal = await import(pathToFileURL(path.join(root, 'backend/platform/legal-acceptance.mjs')).href)
  const mf = new Miniflare(convertV4MiniflareOptions({ name: 'legal-fixture', modules: true, script: 'export default {fetch(){return new Response("fixture")}}', compatibilityDate: '2026-10-26', d1Databases: ['QA_DB'] }))
  try {
    const db = await mf.getD1Database('QA_DB')
    for (const file of schemas) for (const sql of fs.readFileSync(path.join(root, file), 'utf8').replace(/--[^\n]*/g, '').split(';').filter((x) => x.trim())) await db.prepare(sql).run()
    await db.prepare("insert into qa_users(id,email,name,created_at) values('u1','aluno@example.test','Aluno Fixture',0)").run()
    const env = { QA_DB: db, LEGAL_ALLOW_DRAFT: 'true', LEGAL_CAPTURE_REQUEST_METADATA: 'true' }
    const session = { user: { id: 'u1' } }
    const shown = registry.documents.filter((doc) => doc.acceptance && doc.acceptance !== 'marketing').map(({ id, version, sha256 }) => ({ id, version, sha256 }))
    const valid = { groups: { contrato: true, saude: true, aviso: true }, documents: shown, marketingOptIn: false, shownAt: '2026-11-29T12:00:00.000Z' }
    const request = { headers: new Headers({ 'CF-Connecting-IP': '203.0.113.7', 'User-Agent': 'Fixture/1.0' }) }

    // Requisitos expostos à interface: três grupos obrigatórios e marketing opcional.
    const req = legal.acceptanceRequirements()
    assert.deepEqual(req.filter((g) => g.required).map((g) => g.group), ['contrato', 'saude', 'aviso'])
    assert.equal(req.find((g) => g.group === 'marketing').required, false)

    // Nada é presumido: ausência, falso ou "truthy" não contam como aceite.
    await expectFail(() => legal.validateLegalAcceptance(null, { allowDraft: true }), 400, 'LEGAL_ACCEPTANCE_REQUIRED')
    for (const value of [false, 'true', 1, undefined])
      await expectFail(() => legal.validateLegalAcceptance({ ...valid, groups: { ...valid.groups, saude: value } }, { allowDraft: true }), 400, 'LEGAL_ACCEPTANCE_REQUIRED')
    await expectFail(() => legal.validateLegalAcceptance({ ...valid, documents: shown.slice(1) }, { allowDraft: true }), 400, 'LEGAL_ACCEPTANCE_REQUIRED')
    await expectFail(() => legal.validateLegalAcceptance({ ...valid, marketingOptIn: 'sim' }, { allowDraft: true }), 400, 'LEGAL_ACCEPTANCE_INVALID')
    // Página antiga ou texto adulterado: precisa reler a versão atual.
    await expectFail(() => legal.validateLegalAcceptance({ ...valid, documents: shown.map((d, i) => i ? d : { ...d, version: '0.1.0' }) }, { allowDraft: true }), 409, 'LEGAL_VERSION_OUTDATED')
    await expectFail(() => legal.validateLegalAcceptance({ ...valid, documents: shown.map((d, i) => i ? d : { ...d, sha256: '0'.repeat(64) }) }, { allowDraft: true }), 409, 'LEGAL_VERSION_OUTDATED')
    // Minutas não podem ser aceitas sem liberação explícita (bloqueia vendas antes da revisão jurídica).
    await expectFail(() => legal.recordLegalAcceptance({ QA_DB: db }, session, valid, { request }), 503, 'LEGAL_DOCUMENTS_DRAFT')
    await expectFail(() => legal.recordLegalAcceptance(env, { user: {} }, valid, { request }), 401, 'AUTH_REQUIRED')
    await expectFail(() => legal.recordLegalAcceptance(env, session, valid, { request, context: 'outro' }), 400, 'LEGAL_CONTEXT_INVALID')
    assert.equal((await db.prepare('select count(*) as n from legal_acceptances').first()).n, 0, 'falhas não gravam nada')

    // Aceite válido: uma linha por documento, com dados do servidor.
    const now = Date.UTC(2026, 10, 29, 15)
    const result = await legal.recordLegalAcceptance(env, session, { ...valid, acceptedAt: '1999-01-01' }, { request, orderId: 'order-1', now })
    assert.equal(result.ok, true)
    const rows = (await db.prepare('select * from legal_acceptances order by document_id').all()).results
    assert.deepEqual(rows.map((r) => r.document_id), ['politica-de-privacidade', 'politica-de-reembolso', 'termo-de-saude', 'termos-de-uso'])
    for (const row of rows) {
      const doc = registry.get(row.document_id)
      assert.equal(row.user_id, 'u1'); assert.equal(row.version, doc.version); assert.equal(row.content_sha256, doc.sha256)
      assert.equal(row.accepted_at, now, 'horário do servidor, nunca do navegador')
      assert.equal(row.statement, registry.statements[doc.acceptance], 'texto exato exibido')
      assert.equal(row.kind, { contrato: 'aceite', saude: 'ciencia', aviso: 'aviso' }[doc.acceptance])
      assert.equal(row.order_id, 'order-1'); assert.equal(row.ip, '203.0.113.7'); assert.equal(row.user_agent, 'Fixture/1.0')
      assert.equal(row.client_shown_at, '2026-11-29T12:00:00.000Z')
    }
    assert.equal((await db.prepare('select count(*) as n from legal_document_versions').first()).n, 4, 'versões registradas')
    assert.equal((await db.prepare('select count(*) as n from marketing_consents').first()).n, 0, 'marketing não autorizado não gera registro')

    // Repetir o mesmo pedido não duplica evidência; outro pedido gera novo registro.
    await legal.recordLegalAcceptance(env, session, valid, { request, orderId: 'order-1', now: now + 1000 })
    assert.equal((await db.prepare('select count(*) as n from legal_acceptances').first()).n, 4, 'idempotente por pedido')
    await legal.recordLegalAcceptance(env, session, { ...valid, marketingOptIn: true }, { request, orderId: 'order-2', now: now + 2000 })
    assert.equal((await db.prepare('select count(*) as n from legal_acceptances').first()).n, 8)
    const optIn = await db.prepare('select * from marketing_consents').first()
    assert.equal(optIn.granted, 1); assert.equal(optIn.statement, registry.statements.marketing); assert.equal(optIn.source, 'checkout')

    // Retirada do marketing é um novo registro (histórico preservado).
    await legal.setMarketingConsent(env, session, false, { now: now + 3000 })
    const history = (await db.prepare('select granted from marketing_consents order by at').all()).results.map((r) => r.granted)
    assert.deepEqual(history, [1, 0])

    // Situação: nada pendente para a versão atual.
    const status = await legal.acceptanceStatus(env, 'u1')
    assert.deepEqual(status.pending, [])
    assert.ok(status.accepted.some((a) => a.documentId === 'termos-de-uso' && a.version === registry.get('termos-de-uso').version))

    // As instruções podem entrar no mesmo batch do pedido (atomicidade).
    const prepared = legal.legalAcceptanceStatements(env, session, valid, { request, orderId: 'order-3', now })
    assert.equal(prepared.statements.length, 8, 'versão + aceite para cada um dos 4 documentos')
    await db.batch(prepared.statements)
    assert.equal((await db.prepare("select count(*) as n from legal_acceptances where order_id='order-3'").first()).n, 4)
    console.log('Aceite jurídico: validação, evidência do servidor, versões, marketing separado e idempotência verificados em D1 local.')
  } finally {
    await mf.dispose()
  }
}
run().catch((error) => { console.error(error); process.exitCode = 1 })
