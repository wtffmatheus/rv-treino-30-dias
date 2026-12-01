(async () => {
  'use strict'

  if (window.RVApi) await window.RVApi.ready

  const auth = (window.RVCourseStore || window.RVCourseAuthDemo)
  if (!auth.isLoggedIn()) {
    const loginUrl = '/entrar?next=/meus-cursos'
    location.replace(window.RVRoute?.resolve(loginUrl) || loginUrl)
    return
  }

  const account = auth.account()
  if (!account) {
    auth.logout()
    location.replace(window.RVRoute?.resolve('/entrar') || '/entrar')
    return
  }

  document.querySelector('[data-student-name]').textContent = account.name
  document.querySelector('[data-first-name]').textContent = account.name.split(/\s+/)[0] || 'aluno'

  const logoutButton=document.querySelector('[data-logout]')
  logoutButton?.addEventListener('click',async()=>{
    logoutButton.disabled=true
    try{
      const result=await auth.logout()
      if(result?.ok===false)throw new Error(result.message||'Não foi possível encerrar a sessão. Tente novamente.')
      location.href=window.RVRoute?.resolve('/entrar')||'/entrar'
    }catch(error){
      const notice=document.createElement('p');notice.setAttribute('role','alert');notice.textContent=error.message||'Não foi possível encerrar a sessão. Tente novamente.'
      document.querySelector('main').prepend(notice);logoutButton.disabled=false
    }
  })
  if(logoutButton)logoutButton.disabled=false

  const grid = document.querySelector('[data-course-list]')
  const items = Array.isArray(account.entitlements) ? account.entitlements : []

  if (window.RVApi?.platformMode && window.RVStudentDashboard) {
    const catalog = document.querySelector('[data-my-courses]')
    if (window.RVApi.platformAdmin && catalog && window.RVStudentCourses) {
      catalog.hidden = false
      document.querySelector('[data-rv30-heading]').textContent = 'RV Treino 30 Dias em detalhe'
      await window.RVStudentCourses.mount(catalog)
      // Contas sem matrícula no RV 30 não veem o painel detalhado do programa.
      if (!catalog.querySelector('[data-course-id="rv30"]') && catalog.querySelector('[data-course-id]')) { document.querySelector('[data-rv30-detail]').hidden = true; return }
    }
    await window.RVStudentDashboard.mount(grid)
  } else if (!items.length) {
    grid.innerHTML = '<div class="course-empty">Nenhum programa está com acesso ativo nesta conta. Se você acabou de comprar, aguarde a confirmação do pagamento. O fim do prazo de acesso não exclui sua conta ou histórico. Em caso de dúvida, fale com a RV Fisiologia.</div>'
  } else {
    const summary = auth.courseProgressSummary('rv30')
    const brand = window.RV_COURSE_CONFIG.courses.find(course => course.id === 'rv30')?.brand
    grid.innerHTML = items.map((id) => id === 'rv30' ? `
      <article class="my-course-card">
        <div class="my-course-cover">${brand?.logoSquare ? `<img src="${brand.logoSquare}" alt="" width="160" height="160">` : ''}<small>PROGRAMA DE 30 DIAS</small></div>
        <div class="my-course-copy">
          <small>ACESSO LIBERADO</small>
          <h3>RV 30</h3>
          <p>Seu projeto de 30 dias com vídeos, orientações, comentários e acompanhamento de progresso.</p>
          <p class="tiny-note">${account.testAccount ? 'Liberação de teste por 365 dias, sem cobrança, com encerramento automático ao final do prazo.' : 'Programa de 30 dias · Acesso por 365 dias a partir do pagamento aprovado, com encerramento automático ao final do prazo.'}</p>
          <div class="student-progress-line"><strong>${summary.completed} de 30 dias</strong><span>${summary.percent}% concluído</span></div>
          <progress class="native-progress native-progress--small" max="30" value="${summary.completed}" aria-label="Progresso no RV 30"></progress>
          <a class="button button--primary" href="/curso/rv30?day=${summary.nextDay}">${summary.completed ? 'Continuar de onde parei' : 'Começar projeto'}</a>
        </div>
      </article>` : '').join('')
  }

})()
