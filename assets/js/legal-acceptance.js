/* Bloco de aceite jurídico para a inscrição. Requer assets/js/legal-documents.js antes.
 * Uso (integração do checkout):
 *   const legal = RVLegalAcceptance.mount(document.querySelector('[data-legal-acceptance]'), { priceCents: 49900, accessDays: 365 })
 *   if (!legal.reportValidity()) return            // impede seguir sem as confirmações
 *   body.legal = legal.payload()                    // enviado junto com POST /api/orders
 * Regras: caixas nunca pré-marcadas; marketing separado e opcional; o servidor grava data, hora e versão.
 */
(() => {
  'use strict'
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag)
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'text') node.textContent = value
      else if (value === true) node.setAttribute(key, '')
      else if (value !== false && value != null) node.setAttribute(key, value)
    }
    node.append(...children)
    return node
  }
  const money = (cents) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
  const link = (doc) => el('a', { href: doc.path, target: '_blank', rel: 'noopener', text: doc.title + ' (v' + doc.version + ')' })

  function withLinks(statement, docs) {
    // Substitui o título de cada documento no texto oficial por um link para a versão exibida.
    const fragment = document.createDocumentFragment()
    let rest = statement
    for (const doc of docs) {
      const shortTitle = doc.title.replace(/ \(.*$/, '')
      const at = rest.indexOf(shortTitle)
      if (at < 0) continue
      fragment.append(rest.slice(0, at), el('a', { href: doc.path, target: '_blank', rel: 'noopener', text: shortTitle }))
      rest = rest.slice(at + shortTitle.length)
    }
    fragment.append(rest)
    return fragment
  }

  function mount(container, options = {}) {
    const legal = window.RVLegal
    if (!container || !legal) throw new Error('RVLegalAcceptance: container ou RVLegal ausente.')
    const course = (window.RV_COURSE_CONFIG?.courses || []).find((item) => item.id === 'rv30') || {}
    const priceCents = Number(options.priceCents ?? course.priceCents)
    const accessDays = Number(options.accessDays ?? course.accessDurationDays ?? 365)
    const shownAt = new Date().toISOString()
    const id = 'rv-legal-' + Math.random().toString(36).slice(2, 8)
    const groups = { contrato: legal.group('contrato'), saude: legal.group('saude'), aviso: legal.group('aviso') }

    const summary = el('section', { class: 'rv-legal-summary', 'aria-labelledby': id + '-summary' },
      el('h3', { id: id + '-summary', text: 'Resumo antes de pagar' }),
      el('ul', {},
        el('li', {}, el('strong', { text: 'Valor: ' }), Number.isFinite(priceCents) ? money(priceCents) + ', pagamento único, sem renovação automática.' : 'exibido no ambiente de pagamento.'),
        el('li', {}, el('strong', { text: 'Acesso: ' }), accessDays + ' dias a partir do pagamento aprovado. O programa tem uma sequência de 30 dias.'),
        el('li', {}, el('strong', { text: 'Arrependimento: ' }), 'até 7 dias corridos, com reembolso integral, mesmo depois de começar os treinos.'),
        el('li', {}, el('strong', { text: 'Depois de 7 dias: ' }), 'sem reembolso por simples desistência. Falhas do serviço continuam garantidas pela lei.'),
        el('li', {}, el('strong', { text: 'Saúde: ' }), 'o programa não substitui avaliação médica. Interrompa o exercício diante de sinais de alerta.')))

    const box = (name, statement, docs, required) => {
      const input = el('input', { type: 'checkbox', name: 'legal-' + name, id: id + '-' + name, required })
      input.checked = false // nunca pré-marcado, mesmo após voltar no histórico
      const label = el('label', { class: 'rv-legal-check', for: id + '-' + name }, input, el('span', {}, withLinks(statement, docs)))
      return { input, label }
    }
    const contrato = box('contrato', legal.statements.contrato, groups.contrato, true)
    const saude = box('saude', legal.statements.saude, groups.saude, true)
    const marketing = box('marketing', legal.statements.marketing, [], false)
    // Privacidade é informada, não "aceita": a base legal do contrato não é o consentimento.
    const aviso = el('p', { class: 'rv-legal-notice' }, withLinks(legal.statements.aviso, groups.aviso))
    const error = el('p', { class: 'rv-legal-error', role: 'alert', hidden: true })
    const drafts = legal.documents.filter((doc) => doc.status !== 'vigente')
    const draftNote = drafts.length ? el('p', { class: 'rv-legal-draft', role: 'note', text: 'Documentos em revisão jurídica: as inscrições permanecem fechadas até a publicação da versão vigente.' }) : ''

    const fieldset = el('fieldset', { class: 'rv-legal-acceptance', 'data-legal-acceptance-root': '' },
      el('legend', { text: 'Documentos da contratação' }), summary,
      el('div', { class: 'rv-legal-checks' }, contrato.label, saude.label), aviso,
      el('div', { class: 'rv-legal-optional' }, marketing.label), error, draftNote)
    container.replaceChildren(fieldset)

    const shown = [...groups.contrato, ...groups.saude, ...groups.aviso]
    const complete = () => contrato.input.checked && saude.input.checked
    const api = {
      element: fieldset,
      isComplete: complete,
      reportValidity() {
        if (complete()) { error.hidden = true; error.textContent = ''; return true }
        error.hidden = false
        error.textContent = 'Marque as duas confirmações obrigatórias para continuar.'
        ;(!contrato.input.checked ? contrato.input : saude.input).focus()
        return false
      },
      payload() {
        if (!complete()) throw new Error('Aceite incompleto.')
        return {
          groups: { contrato: true, saude: true, aviso: true },
          documents: shown.map(({ id: docId, version, sha256 }) => ({ id: docId, version, sha256 })),
          marketingOptIn: marketing.input.checked,
          shownAt
        }
      },
      documents: shown.map(link)
    }
    ;[contrato.input, saude.input].forEach((input) => input.addEventListener('change', () => { if (complete()) { error.hidden = true; error.textContent = '' } }))
    return Object.freeze(api)
  }
  window.RVLegalAcceptance = Object.freeze({ mount })
})()
