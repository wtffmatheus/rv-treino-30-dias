/* Banner e central de preferências de cookies do RV 30.
 * Estado e regras ficam em runtime.js (window.RVConsent); este arquivo só desenha a interface.
 * Itens opcionais começam desligados. Aceitar, rejeitar e personalizar têm o mesmo destaque.
 */
(() => {
  'use strict'
  const CSS = '/assets/css/consentimento.css?v=20261129-legal'
  const CATEGORIES = {
    attribution: {
      title: 'Atribuição de campanhas',
      text: 'Guarda nesta aba do navegador os parâmetros do link de acesso (como utm_source, fbclid e gclid) e os últimos eventos de navegação, para medir a origem das inscrições. Os dados são apagados ao fechar a aba. Nenhuma ferramenta de publicidade ou análise de terceiros está instalada no site.'
    }
  }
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
  const loadStyles = () => new Promise((resolve) => {
    if (document.querySelector('link[data-consent-css]')) return resolve()
    const link = el('link', { rel: 'stylesheet', href: CSS, 'data-consent-css': '' })
    link.addEventListener('load', resolve, { once: true })
    link.addEventListener('error', resolve, { once: true })
    document.head.append(link)
  })
  const formatDate = (iso) => {
    try { return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(iso)) } catch { return iso }
  }

  function choicesFieldset(consent, idPrefix) {
    const current = consent.get()?.choices || {}
    const fieldset = el('fieldset', { class: 'rv-consent-options' }, el('legend', { text: 'Escolha o que pode ser usado' }))
    fieldset.append(el('div', { class: 'rv-consent-option rv-consent-option--fixed' },
      el('div', {}, el('strong', { text: 'Necessários' }), el('span', { class: 'rv-consent-badge', text: 'Sempre ativos' })),
      el('p', { text: 'Sessão de login, segurança, proteção contra abuso e registro da sua escolha de cookies. Sem eles, o login e a área do aluno não funcionam.' })))
    for (const category of consent.categories) {
      const info = CATEGORIES[category] || { title: category, text: '' }
      const id = `${idPrefix}-${category}`
      const box = el('input', { type: 'checkbox', id, name: category, 'aria-describedby': id + '-desc' })
      box.checked = current[category] === true
      fieldset.append(el('div', { class: 'rv-consent-option' },
        el('label', { for: id }, box, el('strong', { text: info.title }), el('span', { class: 'rv-consent-badge rv-consent-badge--optional', text: 'Opcional' })),
        el('p', { id: id + '-desc', text: info.text })))
    }
    return fieldset
  }
  const readChoices = (root) => Object.fromEntries([...root.querySelectorAll('.rv-consent-options input[type=checkbox]')].map((box) => [box.name, box.checked]))

  function banner(consent, { expanded = false } = {}) {
    document.querySelector('[data-consent-banner]')?.remove()
    const title = el('h2', { id: 'rv-consent-title', text: 'Cookies e armazenamento no navegador' })
    const text = el('p', { id: 'rv-consent-text' },
      'Usamos itens necessários para o site funcionar. Com a sua permissão, guardamos nesta aba a origem do link de acesso. Itens opcionais ficam desligados até você escolher. ',
      el('a', { href: '/politica-de-cookies', text: 'Política de Cookies' }))
    const panel = el('div', { class: 'rv-consent-panel', id: 'rv-consent-panel', hidden: !expanded })
    const fieldset = choicesFieldset(consent, 'rv-consent-banner')
    const saveButton = el('button', { type: 'button', class: 'rv-consent-button', 'data-consent-save': '', text: 'Salvar escolhas' })
    panel.append(fieldset, el('div', { class: 'rv-consent-actions' }, saveButton))
    // Rótulos curtos e iguais em peso visual; o nome acessível completo começa pelo texto visível.
    const accept = el('button', { type: 'button', class: 'rv-consent-button', 'data-consent-accept': '', 'aria-label': 'Aceitar itens opcionais', text: 'Aceitar' })
    const reject = el('button', { type: 'button', class: 'rv-consent-button', 'data-consent-reject': '', 'aria-label': 'Rejeitar itens opcionais', text: 'Rejeitar' })
    const customize = el('button', { type: 'button', class: 'rv-consent-button', 'data-consent-customize': '', 'aria-expanded': String(expanded), 'aria-controls': 'rv-consent-panel', 'aria-label': 'Personalizar escolhas', text: 'Personalizar' })
    const section = el('section', { class: 'rv-consent', 'data-consent-banner': '', role: 'region', 'aria-labelledby': 'rv-consent-title', 'aria-describedby': 'rv-consent-text' },
      el('div', { class: 'rv-consent-inner' }, title, text, el('div', { class: 'rv-consent-actions' }, accept, reject, customize), panel))
    const close = (value) => {
      const hadFocus = section.contains(document.activeElement)
      section.remove()
      announce(value)
      if (hadFocus) (document.querySelector('main') || document.body).focus?.({ preventScroll: true })
    }
    accept.addEventListener('click', () => close(consent.set(Object.fromEntries(consent.categories.map((c) => [c, true])), 'accept_all')))
    reject.addEventListener('click', () => close(consent.set({}, 'reject_all')))
    customize.addEventListener('click', () => {
      panel.hidden = !panel.hidden
      customize.setAttribute('aria-expanded', String(!panel.hidden))
      if (!panel.hidden) panel.querySelector('input')?.focus()
    })
    saveButton.addEventListener('click', () => close(consent.set(readChoices(panel), 'custom')))
    document.body.append(section)
    return section
  }

  function announce(value) {
    let live = document.querySelector('[data-consent-live]')
    if (!live) { live = el('p', { class: 'rv-consent-live', 'data-consent-live': '', role: 'status', 'aria-live': 'polite' }); document.body.append(live) }
    const any = Object.values(value.choices).some(Boolean)
    live.textContent = any ? 'Preferências salvas: itens opcionais permitidos.' : 'Preferências salvas: somente itens necessários.'
  }

  function center(consent, root) {
    root.replaceChildren()
    const status = el('p', { class: 'rv-consent-status', role: 'status', 'aria-live': 'polite' })
    const describe = () => {
      const value = consent.get()
      status.textContent = value
        ? `Escolha registrada neste navegador em ${formatDate(value.decidedAt)}: ${Object.values(value.choices).some(Boolean) ? 'itens opcionais permitidos' : 'somente itens necessários'}.`
        : 'Nenhuma escolha registrada neste navegador. Itens opcionais estão desligados.'
    }
    const form = el('form', { class: 'rv-consent-center' })
    const save = el('button', { type: 'submit', class: 'rv-consent-button', text: 'Salvar preferências' })
    const rejectAll = el('button', { type: 'button', class: 'rv-consent-button', text: 'Rejeitar opcionais' })
    form.append(choicesFieldset(consent, 'rv-consent-center'), el('div', { class: 'rv-consent-actions' }, save, rejectAll), status)
    form.addEventListener('submit', (event) => { event.preventDefault(); consent.set(readChoices(form), 'custom'); describe() })
    rejectAll.addEventListener('click', () => { consent.set({}, 'reject_all'); form.querySelectorAll('input[type=checkbox]').forEach((box) => { box.checked = false }); describe() })
    describe()
    root.append(form)
  }

  async function start() {
    const consent = window.RVConsent
    if (!consent) return
    const centerRoot = document.querySelector('[data-consent-center]')
    // Páginas de tarefa (login) podem desligar o aviso automático; o botão do rodapé continua disponível.
    const needsBanner = !centerRoot && !consent.get() && document.body.dataset.consentAuto !== 'off'
    if (centerRoot || needsBanner || document.querySelector('[data-consent-open]')) await loadStyles()
    if (centerRoot) center(consent, centerRoot)
    if (needsBanner) banner(consent)
    document.querySelectorAll('[data-consent-open]').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.preventDefault()
        if (centerRoot) { centerRoot.scrollIntoView({ block: 'start' }); centerRoot.querySelector('input')?.focus({ preventScroll: true }); return }
        banner(consent, { expanded: true }).querySelector('input')?.focus()
      })
    })
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
  else start()
})()
