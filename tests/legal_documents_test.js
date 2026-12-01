'use strict'
// Documentos jurídicos: versões, hashes, conteúdo obrigatório, rotas, rodapés e consentimento.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const registry = require('../assets/js/legal-documents.js')
const { hashFor } = require('../scripts/legal-hash.js')
const terms = require('../backend/access-terms.js')

const brl = (cents) => 'R$ ' + (cents / 100).toFixed(2).replace('.', ',')
const ids = ['termos-de-uso', 'politica-de-reembolso', 'termo-de-saude', 'politica-de-privacidade', 'politica-de-cookies']
assert.deepEqual(registry.documents.map((doc) => doc.id).sort(), [...ids].sort(), 'registro com os cinco documentos')

// 1. Cada página corresponde ao registro: versão, data, título, hash do conteúdo e situação.
for (const doc of registry.documents) {
  const html = read(doc.file)
  assert.equal(hashFor(doc), doc.sha256, `${doc.id}: texto alterado sem atualizar versão/hash (node scripts/legal-hash.js)`)
  assert.match(html, new RegExp(`data-legal-document="${doc.id}" data-legal-version="${doc.version.replace(/\./g, '\\.')}"`), `${doc.id}: versão no artigo`)
  assert.match(html, new RegExp(`<dt>Versão</dt><dd>${doc.version.replace(/\./g, '\\.')}`), `${doc.id}: versão visível`)
  assert.match(html, new RegExp(`<time datetime="${doc.updatedAt}">`), `${doc.id}: data da última atualização`)
  assert.match(html, new RegExp(`<h1>${doc.title}</h1>`), `${doc.id}: título`)
  assert.match(html, new RegExp(`<link rel="canonical" href="https://treino\\.rvfisiologista\\.com\\.br${doc.path}">`), `${doc.id}: canonical`)
  assert.equal(doc.history.at(-1).version, doc.version, `${doc.id}: histórico inclui a versão atual`)
  // Minuta nunca aparece como texto final.
  if (doc.status !== 'vigente') assert.match(html, /class="legal-status" role="note"><strong>Minuta em revisão\.<\/strong>/, `${doc.id}: aviso de minuta`)
  // Índice: cada âncora aponta para um id existente.
  for (const [, anchor] of html.matchAll(new RegExp(`href="${doc.path}#([a-z0-9-]+)"`, 'g')))
    assert.match(html, new RegExp(`id="${anchor}"`), `${doc.id}: âncora #${anchor} existe`)
  // Rodapé com todos os documentos, atendimento e preferências.
  for (const other of registry.documents) assert.ok(html.includes(`<a href="${other.path}"`), `${doc.id}: rodapé liga ${other.id}`)
  assert.ok(html.includes('href="/termos#atendimento"') && html.includes('data-consent-open'), `${doc.id}: atendimento e preferências no rodapé`)
  assert.ok(html.includes('assets/js/cookie-consent.js'), `${doc.id}: central de cookies`)
  assert.doesNotMatch(html, /<script[^>]+src="https?:/i, `${doc.id}: sem scripts externos`)
  assert.match(html, /Content-Security-Policy" content="default-src 'self'/, `${doc.id}: CSP`)
}
assert.equal(registry.allFinal(), false, 'documentos ainda são minutas')

// 2. Dados do fornecedor ausentes aparecem como pendência, nunca inventados.
const termos = read('termos.html'), privacidade = read('privacidade.html'), reembolso = read('politica-de-reembolso.html')
for (const item of ['razão social', 'CNPJ ou CPF', 'endereço físico completo', 'e-mail de atendimento'])
  assert.ok(termos.includes(`[pendente: ${item}]`), `Termos: pendência ${item}`)
assert.ok(privacidade.includes('[pendente: nome do encarregado'), 'Privacidade: canal do encarregado pendente')
assert.doesNotMatch(termos + privacidade, /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b|CREF\s*\d/, 'nenhum CNPJ ou registro profissional inventado')

// 3. Condições comerciais iguais às do código (preço, acesso de 365 dias, sequência de 30 dias).
const price = brl(terms.PRICE_CENTS)
for (const text of [price, `${terms.ACCESS_DAYS} dias, contados a partir do pagamento aprovado`, 'o acesso ao programa é removido', 'sequência de treinos organizada em 30 dias'])
  assert.ok(termos.includes(text), `Termos contém: ${text}`)
assert.ok(read('index.html').includes(price) && read('checkout.html').includes(price), 'preço igual na página de inscrição')

// 4. Reembolso: arrependimento integral de 7 dias, sem cláusula que o reduza.
for (const text of ['7 dias corridos', '100% do valor pago', 'O início do programa não extingue o direito', 'sem multa, taxa ou desconto', 'confirmação pelo mesmo meio', 'artigo 49 do Código de Defesa do Consumidor'])
  assert.ok(reembolso.includes(text), `Reembolso contém: ${text}`)
assert.doesNotMatch(reembolso, /perde(rá)? o direito de arrependimento|taxa administrativa de \d|reten[cç][aã]o de \d+ ?%|sem direito a reembolso após (o )?in[ií]cio/i, 'sem restrição ao arrependimento')
assert.doesNotMatch(read('termo-de-saude.html'), /isent[ao] (a empresa|o fornecedor|a profissional) de (toda|qualquer) responsabilidade/i, 'termo de saúde não exclui responsabilidade legal')

// 5. Nenhuma caixa pré-marcada em páginas publicadas.
for (const file of fs.readdirSync(root).filter((name) => name.endsWith('.html')))
  assert.doesNotMatch(read(file), /<input[^>]*type="checkbox"[^>]*\schecked/i, `${file}: caixa pré-marcada`)

// 6. Rotas em todos os servidores: Vercel (cleanUrls + aliases), Cloudflare, dev e sitemap.
const vercel = JSON.parse(read('vercel.json'))
assert.equal(vercel.cleanUrls, true)
assert.ok(vercel.rewrites.some((r) => r.source === '/termos-de-uso' && r.destination === '/termos'))
assert.ok(vercel.rewrites.some((r) => r.source === '/politica-de-privacidade' && r.destination === '/privacidade'))
const redirects = read('_redirects'), dev = read('scripts/dev-server.js'), sitemap = read('sitemap.xml')
for (const [route, file] of [['/termos-de-uso', 'termos.html'], ['/politica-de-privacidade', 'privacidade.html'], ...registry.documents.map((doc) => [doc.path, doc.file])]) {
  assert.match(redirects, new RegExp(`^${route}\\s+/${file.replace('.', '\\.')}\\s+200`, 'm'), `_redirects ${route}`)
  assert.ok(dev.includes(`'${route}': '/${file}'`), `dev-server ${route}`)
}
for (const doc of registry.documents) assert.ok(sitemap.includes(`https://treino.rvfisiologista.com.br${doc.path}<`), `sitemap ${doc.path}`)
assert.ok(require('../scripts/site-files').files.includes('assets/js/legal-documents.js'), 'registro publicado no build')

// 7. Rodapés comerciais com documentos, atendimento e preferências.
for (const file of ['index.html', 'login.html']) {
  const html = read(file)
  for (const doc of registry.documents) assert.ok(html.includes(`<a href="${doc.path}">`), `${file}: rodapé liga ${doc.path}`)
  assert.ok(html.includes('href="/termos#atendimento"') && html.includes('data-consent-open') && html.includes('cookie-consent.js'), `${file}: atendimento e cookies`)
}
assert.ok(read('index.html').includes('desistir em até 7 dias corridos'), 'landing informa o arrependimento de forma ostensiva')

// 8. runtime.js: nada opcional é gravado ou enviado antes do consentimento.
function runtimeSandbox(search, stored = {}) {
  const local = new Map(Object.entries(stored)), session = new Map(), listeners = {}
  const storage = (map) => ({ getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) })
  const document = { addEventListener: (type, fn) => { (listeners[type] ||= []).push(fn) }, dispatchEvent: (event) => { (listeners[event.type] || []).forEach((fn) => fn(event)); return true }, querySelectorAll: () => [], documentElement: { classList: { add() {} } }, body: { prepend() {} } }
  const window = { RV_COURSE_CONFIG: {} }
  const context = vm.createContext({ window, document, location: { search, pathname: '/', hostname: 'treino.rvfisiologista.com.br', href: 'https://treino.rvfisiologista.com.br/' + search, origin: 'https://treino.rvfisiologista.com.br' }, localStorage: storage(local), sessionStorage: storage(session), URLSearchParams, URL, JSON, Date, CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail } }, console })
  vm.runInContext(read('assets/js/runtime.js'), context)
  return { window, document, local, session, listeners }
}
{
  const page = runtimeSandbox('?utm_source=insta&fbclid=abc')
  assert.equal(page.session.size, 0, 'sem consentimento: nada em sessionStorage')
  page.window.RVAnalytics.track('PageView', { page: '/' })
  assert.equal(page.window.dataLayer, undefined, 'sem consentimento: nada enviado ao dataLayer')
  assert.equal(JSON.stringify(page.window.RVAnalytics.attribution()), '{}', 'sem consentimento: atribuição vazia')
  page.window.RVConsent.set({ attribution: true }, 'accept_all')
  assert.deepEqual(JSON.parse(page.session.get('rv-marketing-attribution-v6')), { utm_source: 'insta', fbclid: 'abc' }, 'aceite grava a origem da própria página')
  page.window.RVAnalytics.track('PageView', { page: '/' })
  assert.equal(page.window.dataLayer.length, 1)
  page.window.RVConsent.set({ attribution: false }, 'custom')
  assert.equal(page.session.size, 0, 'revogação apaga atribuição e eventos')
  const stale = runtimeSandbox('?utm_source=x', { 'rv-consent-v1': JSON.stringify({ v: 1, policy: '0.1.0', choices: { attribution: true } }) })
  assert.equal(stale.session.size, 0, 'escolha de versão antiga da política não vale')
  assert.equal(stale.window.RVConsent.policy, registry.get('politica-de-cookies').version, 'versão do consentimento = versão da Política de Cookies')
  const unknown = runtimeSandbox('', {}).window.RVConsent.set({ attribution: true, advertising: true }, 'x')
  assert.deepEqual(Object.keys(unknown.choices), ['attribution'], 'só categorias declaradas')
}
console.log(`Documentos jurídicos: ${registry.documents.length} páginas versionadas, rotas, rodapés e consentimento verificados.`)
