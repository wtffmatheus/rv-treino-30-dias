'use strict'
// Calcula o SHA-256 do conteúdo jurídico (<article data-legal-document>) de cada página.
// Uso: node scripts/legal-hash.js          → lista e indica divergências (exit 1)
//      node scripts/legal-hash.js --write  → grava os hashes em assets/js/legal-documents.js
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const root = path.resolve(__dirname, '..')
const registryFile = path.join(root, 'assets/js/legal-documents.js')

function legalArticle(html, id) {
  const open = html.match(new RegExp(`<article[^>]*data-legal-document="${id}"[^>]*>`))
  if (!open) throw new Error(`Artigo data-legal-document="${id}" não encontrado`)
  const start = open.index
  const end = html.indexOf('</article>', start)
  if (end < 0) throw new Error(`</article> ausente em ${id}`)
  // Normaliza fim de linha para o hash não depender do sistema operacional.
  return html.slice(start, end + '</article>'.length).replace(/\r\n/g, '\n')
}
function hashFor(doc) {
  const html = fs.readFileSync(path.join(root, doc.file), 'utf8')
  return crypto.createHash('sha256').update(legalArticle(html, doc.id), 'utf8').digest('hex')
}
function run() {
  delete require.cache[registryFile]
  const registry = require(registryFile)
  let source = fs.readFileSync(registryFile, 'utf8')
  let stale = 0
  for (const doc of registry.documents) {
    const actual = hashFor(doc)
    const ok = actual === doc.sha256
    if (!ok) stale++
    console.log(`${ok ? 'ok   ' : 'DIFERE'} ${doc.id} v${doc.version} ${actual}`)
    if (!ok && process.argv.includes('--write')) source = source.replace(doc.sha256, actual)
  }
  if (process.argv.includes('--write')) { fs.writeFileSync(registryFile, source); console.log('Hashes gravados.'); return }
  if (stale) { console.error(`${stale} documento(s) com hash divergente. Atualize versão/histórico e rode --write.`); process.exitCode = 1 }
}
if (require.main === module) run()
module.exports = { legalArticle, hashFor }
