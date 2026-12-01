/* Registro único dos documentos jurídicos do RV 30.
 * Fonte para as páginas, o componente de aceite, o módulo do Worker e os testes.
 * Alterou o texto de um documento? Atualize `version`, `updatedAt`, `history` e
 * rode `node scripts/legal-hash.js --write`. O teste falha se o hash divergir.
 * status: 'minuta' (sem revisão jurídica, dados empresariais pendentes) | 'vigente'.
 */
(function (root) {
  'use strict'
  const UPDATED = '2026-12-01'
  const draft = (summary) => [{ version: '0.9.0', date: UPDATED, summary }]
  const documents = [
    { id: 'termos-de-uso', title: 'Termos de Uso', path: '/termos', file: 'termos.html', version: '0.9.0', updatedAt: UPDATED, status: 'minuta', acceptance: 'contrato',
      sha256: 'a15fd7bd52efd4e750f87a25077081d6328c97787f53bdb3092ab128c898afd5', history: draft('Reescrita completa: contratação, conta, acesso de 365 dias, propriedade intelectual, suspensão, atendimento e foro.') },
    { id: 'politica-de-reembolso', title: 'Política de Cancelamento e Reembolso', path: '/politica-de-reembolso', file: 'politica-de-reembolso.html', version: '0.9.0', updatedAt: UPDATED, status: 'minuta', acceptance: 'contrato',
      sha256: 'bdb378191aeac0311568124827c7546a984b3505ffd2d662890bd66dd2cfbfa6', history: draft('Primeira versão: arrependimento de 7 dias, procedimento, estorno e revogação do acesso.') },
    { id: 'termo-de-saude', title: 'Termo de Ciência sobre Atividade Física e Saúde', path: '/termo-de-saude', file: 'termo-de-saude.html', version: '0.9.0', updatedAt: UPDATED, status: 'minuta', acceptance: 'saude',
      sha256: 'b31d62f74b8ec18df049c4d71c807516c53dfec71798ad851e81357c05a56d4b', history: draft('Primeira versão: riscos, limites individuais, sinais de alerta e limites da orientação digital.') },
    { id: 'politica-de-privacidade', title: 'Política de Privacidade', path: '/privacidade', file: 'privacidade.html', version: '0.9.0', updatedAt: UPDATED, status: 'minuta', acceptance: 'aviso',
      sha256: 'ee63efee7feea4c8e32a9198e9ecf1773ea705be322be40be2851168816a5704', history: draft('Reescrita com base no levantamento dos dados efetivamente tratados pelo sistema.') },
    { id: 'politica-de-cookies', title: 'Política de Cookies', path: '/politica-de-cookies', file: 'politica-de-cookies.html', version: '0.9.0', updatedAt: UPDATED, status: 'minuta', acceptance: null,
      sha256: '39b9f1e76406442315b10bdd9cab67cb2a375ff6d49837f52c280138cb643825', history: draft('Primeira versão: inventário de cookies e armazenamento local, com central de preferências.') }
  ]
  // Textos exatos exibidos ao lado de cada caixa. O servidor grava o texto aceito.
  const statements = {
    contrato: 'Li e aceito os Termos de Uso e a Política de Cancelamento e Reembolso.',
    saude: 'Li o Termo de Ciência sobre Atividade Física e Saúde e estou ciente das orientações e dos riscos nele descritos.',
    aviso: 'Seus dados pessoais serão tratados conforme a Política de Privacidade, disponível para leitura antes do pagamento.',
    marketing: 'Quero receber novidades e ofertas da RV Fisiologia por e-mail. Posso cancelar quando quiser. (Opcional)'
  }
  const pendingBusinessData = ['razão social', 'CNPJ ou CPF do fornecedor', 'endereço físico', 'e-mail de atendimento', 'canal de privacidade (encarregado)', 'registro profissional da responsável técnica']
  const byId = Object.fromEntries(documents.map((doc) => [doc.id, Object.freeze({ ...doc, history: Object.freeze(doc.history.map(Object.freeze)) })]))
  const api = Object.freeze({
    documents: Object.freeze(documents.map((doc) => byId[doc.id])),
    statements: Object.freeze(statements),
    pendingBusinessData: Object.freeze(pendingBusinessData),
    get: (id) => byId[id] || null,
    group: (name) => Object.values(byId).filter((doc) => doc.acceptance === name),
    allFinal: () => documents.every((doc) => doc.status === 'vigente')
  })
  if (typeof module === 'object' && module && module.exports) module.exports = api
  else root.RVLegal = api
})(typeof self !== 'undefined' ? self : this)
