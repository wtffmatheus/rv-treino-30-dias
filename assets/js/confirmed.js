(async () => {
  'use strict'

  if (window.RVApi) await window.RVApi.ready

  const auth = (window.RVCourseStore || window.RVCourseAuthDemo)
  const params = new URLSearchParams(location.search)
  const requestedOrderId = params.get('pedido')
  if (window.RVApi?.serverMode) {
    const path = requestedOrderId ? `/api/orders/${encodeURIComponent(requestedOrderId)}` : null
    let result = path ? await window.RVApi.request(path) : null
    const paymentId = params.get('payment_id') || params.get('collection_id') || ''
    if ((result?.order?.test || result?.order?.reconciliationAvailable) && /^\d{1,18}$/.test(paymentId)) {
      const updated = await window.RVApi.request(path + '/reconcile', { method: 'POST', body: { paymentId } })
      if (updated.ok) result = updated
    }
    const confirmed = result?.ok && result.order?.status === 'approved'
    document.querySelector('h1').textContent = confirmed ? 'Pagamento aprovado.' : 'Acompanhando sua inscrição.'
    document.querySelector('.eyebrow').textContent = 'STATUS DO PEDIDO'
    document.querySelector('[data-create-access-form]').hidden = true
    document.querySelector('.success-icon').hidden = !confirmed
    document.querySelector('[data-confirm-copy]').textContent = confirmed
      ? result.order.reconciliationAvailable && !result.order.accessGranted
        ? 'O Mercado Pago confirmou o pagamento. Consulte Meus cursos para verificar a situação do seu acesso.'
        : 'Seu acesso ao RV 30 dura 365 dias a partir do pagamento aprovado. Consulte Meus cursos para acompanhar seu acesso ao programa.'
      : result?.ok && ['refunded', 'chargeback'].includes(result.order.status)
        ? 'O reembolso ou a contestação da compra foram confirmados e o acesso ao programa foi removido. Sua conta e seu histórico são mantidos.'
        : result?.ok ? `Seu pedido está ${{pending:'pendente',declined:'recusado',canceled:'cancelado'}[result.order.status] || 'em análise'}. Aguarde a confirmação do pagamento e atualize esta página.` : 'Entre na conta da compra para consultar o pedido. A visita a esta página não confirma um pagamento.'
    const link = document.createElement('a'); link.href = '/meus-cursos'; link.textContent = 'Ir para meus cursos'; link.className = 'button button--primary'
    document.querySelector('[data-confirm-copy]').after(link)
    return
  }
  const order = requestedOrderId ? auth.orderById(requestedOrderId) : auth.currentOrder()
  const form = document.querySelector('[data-create-access-form]')
  const email = document.querySelector('[data-order-email]')
  const error = document.querySelector('[data-form-error]')
  const copy = document.querySelector('[data-confirm-copy]')
  const existingBox = document.querySelector('[data-existing-account]')

  window.RVAnalytics?.track('ViewContent', { content_name: 'Pagamento confirmado' })

  if (!order || order.status !== 'approved') {
    document.querySelector('h1').textContent = 'Confirmação de pagamento indisponível.'
    document.querySelector('.eyebrow').textContent = 'STATUS DO PEDIDO'
    document.querySelector('.success-icon').hidden = true
    document.title = 'Status do pagamento | RV Fisiologia'
    if (copy) copy.textContent = 'Não encontramos uma confirmação válida de pagamento neste ambiente de teste.'
    if (form) form.hidden = true
    return
  }

  document.querySelector('h1').textContent = 'Seu acesso ao RV 30 está quase pronto.'
  document.querySelector('.success-icon').hidden = false
  const existing = auth.userByEmail(order.email)
  if (email) email.value = order.email

  if (existing) {
    const result = auth.grantCurrentOrderToExistingUser(order.id)
    if (!result.ok) {
      if (copy) copy.textContent = 'Encontramos sua conta, mas não foi possível vincular este pedido no teste.'
      if (form) form.hidden = true
      return
    }
    if (form) form.hidden = true
    if (copy) copy.textContent = 'A compra foi vinculada à conta que já existe para este e-mail. Sua senha atual não foi alterada.'
    if (existingBox) existingBox.hidden = false
    return
  }

  if (copy) copy.textContent = 'Agora crie uma senha para acessar sua área do aluno.'
  if (form) form.hidden = false
  form?.addEventListener('submit', (event) => {
    event.preventDefault()
    if (error) error.textContent = ''
    const data = new FormData(form)
    const password = String(data.get('password') || '')
    const confirm = String(data.get('confirm') || '')

    if (password.length < 8) {
      if (error) error.textContent = 'A senha precisa ter pelo menos 8 caracteres.'
      return
    }
    if (password !== confirm) {
      if (error) error.textContent = 'As senhas não coincidem.'
      return
    }

    const result = auth.claimApprovedOrder(password, order.id)
    if (!result.ok) {
      if (error) error.textContent = result.message
      return
    }
    const loginUrl = '/entrar?novo=1'
    location.href = window.RVRoute?.resolve(loginUrl) || loginUrl
  })
})()
