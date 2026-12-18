(async () => {
  'use strict'

  if (window.RVApi) await window.RVApi.ready

  const serverMode = window.RVApi?.serverMode === true
  const durationLabel = seconds => { const total=Math.ceil(seconds); return total>=60?`${Math.floor(total/60)} min ${total%60} s`:`${total} s` }
  const liveLessons = serverMode ? window.RVApi.course().lessons : null
  const CONTENT = (Array.isArray(window.RV30_CONTENT) ? window.RV30_CONTENT : []).map(item => {
    if (!serverMode) return item
    const lesson = liveLessons.find(value => value.day === item.day)
    return { ...item, title: lesson?.title || item.title, description: lesson?.description || item.description,
      duration: Number.isFinite(lesson?.durationSeconds) && lesson.durationSeconds > 0 ? durationLabel(lesson.durationSeconds) : 'Duração em preparação',
      time: lesson?.materials?.length ? lesson.materials.join(', ') : 'Confira os materiais nas orientações do vídeo.',
      objective: lesson?.objective || 'Objetivo em revisão pela responsável.',
      instructions: lesson?.instructions ? [['Orientações da aula',lesson.instructions],...(lesson.warnings||[]).map(text=>['Aviso',text])] : [['Conteúdo em revisão','Confira as orientações apresentadas no vídeo. As instruções editoriais desta aula aguardam revisão da responsável.']],
      phase: item.day === 0 ? 'Comece aqui' : lesson?.available === true ? 'Aula disponível' : 'Conteúdo em preparação',
      order: lesson?.order || item.day, coverUrl: lesson?.coverUrl || '', durationInformed:lesson?.durationLabel||'',
      videoUrl: '', available: lesson?.available === true }
  })
  if(serverMode)CONTENT.sort((a,b)=>a.order-b.order)
  const auth = (window.RVCourseStore || window.RVCourseAuthDemo)
  const params = new URLSearchParams(location.search)
  const demoMode = window.RV_COURSE_CONFIG?.testMode === true && params.get('demo') === '1'
  const courseId = 'rv30'
  const DEMO_PROGRESS_KEY = 'rv30-demo-progress-v6'
  const DEMO_COMMENTS_KEY = 'rv30-demo-comments-v6'
  const $ = (selector) => document.querySelector(selector)
  const routeMatch = location.pathname.match(/^\/curso\/rv30(?:\/dia\/(\d+))?$/)
  const courseRoute = routeMatch ? '/curso/rv30' : 'area.html'

  if (!CONTENT.length) {
    document.body.innerHTML = '<main class="center-portal"><section class="auth-card"><h1>Conteúdo indisponível.</h1><p>O catálogo de aulas não foi carregado.</p></section></main>'
    return
  }

  if (!demoMode && auth?.isLoggedIn() && !auth?.hasAccess(courseId)) {
    location.replace(window.RVRoute?.resolve('/meus-cursos') || '/meus-cursos')
    return
  }
  if (!demoMode && !auth?.isLoggedIn()) {
    const loginUrl = `/entrar?next=${encodeURIComponent('/curso/rv30')}`
    location.replace(window.RVRoute?.resolve(loginUrl) || loginUrl)
    return
  }

  const account = demoMode ? null : auth.account()
  const studentLabel = $('[data-course-student]')
  if (studentLabel) studentLabel.textContent = demoMode ? 'Demonstração' : account?.name || 'Aluno'

  let selectedDay = Math.min(30, Math.max(0, Number(params.get('day') || routeMatch?.[1]) || 0))

  function readJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value))
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]))
  }

  function progressDays() {
    if (!demoMode) return auth.progress(courseId)
    const days = readJson(DEMO_PROGRESS_KEY, [])
    return Array.isArray(days) ? days : []
  }

  function setProgressDay(day, complete) {
    if (!demoMode) return auth.setDayComplete(courseId, day, complete)
    const done = new Set(progressDays())
    complete ? done.add(day) : done.delete(day)
    writeJson(DEMO_PROGRESS_KEY, [...done].sort((a, b) => a - b))
    return { ok: true }
  }

  function userComments(day) {
    if (!demoMode) return auth.comments(courseId, day)
    const map = readJson(DEMO_COMMENTS_KEY, {})
    return Array.isArray(map[day]) ? map[day] : []
  }

  function addUserComment(day, text) {
    if (!demoMode) return auth.addComment(courseId, day, text)
    const clean = String(text || '').trim().slice(0, 600)
    if (!clean) return { ok: false }
    const map = readJson(DEMO_COMMENTS_KEY, {})
    map[day] = Array.isArray(map[day]) ? map[day] : []
    map[day].push({
      id: `demo_${Date.now()}`,
      name: 'Aluno (teste)',
      text: clean,
      createdAt: new Date().toISOString(),
      status: 'open'
    })
    writeJson(DEMO_COMMENTS_KEY, map)
    return { ok: true }
  }

  function renderSidebar() {
    const done = new Set(progressDays())
    const picker = $('[data-day-picker]')
    if (picker) {
      picker.replaceChildren(...CONTENT.map((item) => new Option(`${item.day === 0 ? 'Introdução' : `Dia ${item.day}`} - ${item.title}`, String(item.day))))
      picker.value = String(selectedDay)
    }
    const list = $('[data-day-list]')
    if (!list) return
    const openGroup = new Set([...list.querySelectorAll('details[open]')].map(group => group.dataset.start))
    const rows = CONTENT.map((item) => {
      const complete = done.has(item.day)
      const active = selectedDay === item.day
      return `<button type="button" aria-label="${item.day === 0 ? 'Introdução' : `Dia ${item.day}`}${complete ? ', concluído' : ''}" class="course-day-btn ${active ? 'is-active' : ''} ${complete ? 'is-complete' : ''}" data-select-day="${item.day}" ${active ? 'aria-current="page"' : ''}>
        <span class="course-day-number">${item.day === 0 ? '00' : String(item.day).padStart(2, '0')}</span>
        <span><strong>${item.day === 0 ? 'Introdução' : `Dia ${item.day}`}</strong><small>${escapeHtml(item.phase)}</small></span>
        <span class="course-day-state" aria-label="${complete ? 'Concluído' : 'Pendente'}">${complete ? '✓' : ''}</span>
      </button>`
    })
    list.replaceChildren()
    for (let start = 0; start <= 29; start += 7) {
      const end = Math.min(start + 7, 30)
      const first = start + 1
      const group = document.createElement('details')
      group.dataset.start = String(first)
      group.open = (selectedDay >= first && selectedDay <= end) || openGroup.has(String(first))
      const label = document.createElement('summary')
      label.textContent = first === end ? 'Dia ' + first : 'Dias ' + first + '–' + end
      group.append(label)
      for (const [index, item] of CONTENT.entries()) {
        if (item.day === 0 && start === 0) list.insertAdjacentHTML('beforeend', rows[index])
        if (item.day >= first && item.day <= end) group.insertAdjacentHTML('beforeend', rows[index])
      }
      list.append(group)
    }
  }

  function renderProgress() {
    const done = new Set(progressDays())
    const completedDays = [...done].filter((day) => day >= 1 && day <= 30).length
    const pct = Math.round((completedDays / 30) * 100)
    $('[data-progress-title]').textContent = `${completedDays} de 30`
    const progress = $('[data-progress-native]')
    progress.value = completedDays
    progress.setAttribute('aria-valuetext', `${pct}% concluído`)
    $('[data-progress-copy]').textContent = completedDays ? `${pct}% do projeto concluído.` : 'Conclua os conteúdos para acompanhar sua evolução.'

    const ring = $('[data-rail-ring]')
    if (ring) {
      ring.style.setProperty('--pct', String(pct))
      ring.setAttribute('role', 'img'); ring.setAttribute('aria-label', `${pct}% do programa concluído`)
      const ringValue = $('[data-rail-ring-value]')
      if (ringValue) ringValue.textContent = `${pct}%`
    }
    const completedLabel = $('[data-rail-completed]')
    if (completedLabel) completedLabel.textContent = `${completedDays} ${completedDays === 1 ? 'aula concluída' : 'aulas concluídas'}`
    const remainingLabel = $('[data-rail-remaining]')
    if (remainingLabel) { const remaining = 30 - completedDays; remainingLabel.textContent = `${remaining} ${remaining === 1 ? 'aula restante' : 'aulas restantes'}` }
  }

  function renderTabs() {
    const triggers = document.querySelectorAll('[data-tab-trigger]')
    triggers.forEach((trigger) => {
      const selected = trigger.getAttribute('aria-selected') === 'true'
      const panel = document.getElementById(`panel-${trigger.dataset.tabTrigger}`)
      if (panel) panel.hidden = !selected
    })
  }

  function selectTab(name) {
    document.querySelectorAll('[data-tab-trigger]').forEach((trigger) => {
      const active = trigger.dataset.tabTrigger === name
      trigger.setAttribute('aria-selected', String(active))
      trigger.tabIndex = active ? 0 : -1
    })
    renderTabs()
  }

  function embedVideo(url, title) {
    window.RVLessonActivity?.detach()
    const shell = $('[data-course-video]')
    window.RVLessonPlayer?.unmount(shell)
    shell.replaceChildren()

    if (!url) {
      shell.innerHTML = `<div class="course-video-placeholder"><strong>${escapeHtml(title)}</strong><small>Vídeo em preparação pela equipe RV.</small></div>`
      return
    }
    if(serverMode&&window.RVLessonPlayer){
      window.RVLessonPlayer.mount(shell,{url,title,day:selectedDay,onRetry:()=>renderContent()})
      const cover=CONTENT.find(value=>value.day===selectedDay)?.coverUrl
      if(cover&&shell.querySelector('video'))shell.querySelector('video').poster=cover
      return
    }

    if (/youtube\.com|youtu\.be/.test(url)) {
      const id = url.match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{6,})/)?.[1]
      if (id) {
        shell.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}" title="${escapeHtml(title)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`
        return
      }
    }

    if (/vimeo\.com/.test(url)) {
      const id = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1]
      if (id) {
        shell.innerHTML = `<iframe src="https://player.vimeo.com/video/${id}" title="${escapeHtml(title)}" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`
        return
      }
    }

    const video = document.createElement('video')
    video.controls = true
    video.playsInline = true
    video.preload = 'metadata'
    video.setAttribute('aria-label', title)
    video.addEventListener('error', () => {
      shell.innerHTML = '<div class="course-video-placeholder" role="status"><strong>Não foi possível carregar o vídeo.</strong><small>Selecione este dia novamente para renovar o acesso ou tente mais tarde.</small></div>'
    })
    video.src = url
    shell.append(video)
    window.RVLessonActivity?.mount(video, selectedDay)
  }

  function professionalComment(item) {
    return {
      professional: true,
      name: 'RV Fisiologia',
      text: item.day === 0
        ? 'Use este espaço para dúvidas sobre o funcionamento do projeto. Os comentários ficam ligados ao conteúdo correto.'
        : 'Se surgir uma dúvida específica sobre este conteúdo, registre aqui para que ela fique vinculada ao dia correto.',
      label: 'Comentário fixado'
    }
  }

  function formatDate(value) {
    if (!value) return 'Agora'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return 'Agora'
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date)
  }

  function renderComments(item) {
    if(window.RVApi?.platformAdmin){
      $('[data-comment-count]').textContent='Atendimento privado'
      $('[data-comment-form]').hidden=true
      const link=document.createElement('a');link.className='button button--secondary';link.href='/suporte'+(item.day?'?day='+item.day:'');link.textContent=item.day?'Enviar dúvida sobre o dia '+item.day:'Abrir atendimento'
      $('[data-comment-list]').replaceChildren(link)
      $('.comment-note').textContent='Sua conversa com a equipe é privada e fica registrada na central de atendimento.'
      return
    }
    if (window.RVApi?.qaOnly) {
      $('[data-comment-count]').textContent = 'Em preparação'
      $('[data-comment-list]').replaceChildren()
      $('[data-comment-form]').hidden = true
      $('.comment-note').textContent = 'Comentários e atendimento pela plataforma ainda estão em preparação. Neste acesso de teste, você pode assistir aos vídeos e salvar o progresso no servidor.'
      return
    }
    const comments = [professionalComment(item), ...userComments(item.day)]
    $('[data-comment-count]').textContent = `${comments.length} ${comments.length === 1 ? 'comentário' : 'comentários'}`
    $('[data-comment-list]').innerHTML = comments.map((comment) => `
      <article class="comment-card ${comment.professional ? 'is-professional' : ''}">
        <div class="comment-avatar">${comment.professional ? 'RV' : 'AL'}</div>
        <div>
          <div class="comment-card-head"><strong>${escapeHtml(comment.name || 'Aluno')}</strong>${comment.professional ? '<span>PROFISSIONAL</span>' : comment.status === 'answered' ? `<span>${comment.adminReply ? 'RESPONDIDO' : 'TRATADO'}</span>` : ''}</div>
          <p>${escapeHtml(comment.text)}</p>
          <time>${escapeHtml(comment.label || formatDate(comment.createdAt))}</time>
          ${comment.adminReply ? `<div class="comment-reply"><small>RESPOSTA DA RV</small><p>${escapeHtml(comment.adminReply.text)}</p><time>${escapeHtml(formatDate(comment.adminReply.createdAt))}</time></div>` : ''}
        </div>
      </article>`).join('')
  }

  function renderContent() {
    const item = CONTENT.find(value=>value.day===selectedDay)
    const done = new Set(progressDays())
    if (!item) return

    $('[data-day-pill]').textContent = item.day === 0 ? 'INTRODUÇÃO' : `DIA ${String(item.day).padStart(2, '0')}`
    $('[data-phase-label]').textContent = serverMode?'PROGRAMA RV 30':item.phase.toUpperCase()
    $('[data-title]').textContent = item.title
    $('[data-description]').textContent = item.description
    $('[data-time]').textContent = item.time
    $('[data-duration]').textContent = item.duration
    let informed=document.querySelector('[data-duration-informed]')
    if(!informed){informed=document.createElement('small');informed.dataset.durationInformed='true';$('[data-duration]').after(informed)}
    informed.textContent=item.durationInformed?'Duração informada: '+item.durationInformed:''
    $('[data-type]').textContent = item.type
    $('[data-objective]').textContent = item.objective
    $('[data-content-status]').textContent = done.has(item.day) ? 'Conteúdo concluído' : 'Conteúdo disponível'
    const warning = item.instructions.find(([title]) => title === 'Aviso')
    const tipBox = $('[data-tip-box]')
    if (tipBox) {
      tipBox.hidden = !warning
      if (warning) $('[data-tip-text]').textContent = warning[1]
    }
    $('[data-instructions]').innerHTML = item.instructions.filter(([title]) => title !== 'Aviso').map(([title, text]) => `<li><div><strong>${escapeHtml(title)}</strong><span>${escapeHtml(text)}</span></div></li>`).join('')
    selectTab('sobre')

    renderCompletion(item)

    const index=CONTENT.findIndex(value=>value.day===item.day)
    $('[data-prev]').disabled = index<=0
    $('[data-next]').disabled = index>=CONTENT.length-1
    const prevItem = index > 0 ? CONTENT[index - 1] : null
    const nextItem = index < CONTENT.length - 1 ? CONTENT[index + 1] : null
    const prevPreview = $('[data-prev-preview]'); if (prevPreview) prevPreview.textContent = prevItem ? `${prevItem.day === 0 ? 'Introdução' : `Dia ${prevItem.day}`} — ${prevItem.title}` : ''
    const nextPreview = $('[data-next-preview]'); if (nextPreview) nextPreview.textContent = nextItem ? `${nextItem.day === 0 ? 'Introdução' : `Dia ${nextItem.day}`} — ${nextItem.title}` : ''

    embedVideo(item.videoUrl, item.videoTitle)
    if (serverMode && item.available) {
      const requestedDay = item.day
      $('[data-course-video]').innerHTML = '<div class="course-video-placeholder" role="status">Carregando sua aula…</div>'
      window.RVApi.request(`/api/courses/rv30/days/${requestedDay}/video`).then(result => {
        if (selectedDay !== requestedDay) return
        if (result.ok) embedVideo(result.url, item.videoTitle)
        else {
          embedVideo('', item.videoTitle)
          $('[data-course-video] small').textContent = result.message
        }
      })
    }
    renderComments(item)
    renderSidebar()
    renderProgress()

    const search = new URLSearchParams()
    if (demoMode) search.set('demo', '1')
    search.set('day', String(item.day))
    history.replaceState({}, '', `${courseRoute}?${search.toString()}`)
  }

  function selectDay(day) {
    selectedDay = Math.min(30, Math.max(0, Number(day)))
    renderContent()
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.querySelector('.course-title')?.animate([{transform:'translateX(6px)',opacity:.7},{transform:'none',opacity:1}],{duration:220,easing:'ease-out'})
    }
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }

  const saving = new Set()
  const messages = new Map()
  function renderCompletion(item) {
    const button = $('[data-complete]')
    const complete = done.has(item.day)
    button.textContent = complete ? '✓ Concluído' : 'Marcar como concluído'
    button.setAttribute('aria-pressed', String(complete))
    button.classList.toggle('button--secondary', complete)
    button.classList.toggle('button--primary', !complete)

    const unavailable = serverMode && !item.available
    const busy = saving.has(item.day)
    button.disabled = unavailable || busy
    button.setAttribute('aria-busy', String(busy))
    if (busy) button.textContent = 'Salvando…'
    $('[data-content-status]').textContent = unavailable ? 'Vídeo em preparação' : complete ? 'Conteúdo concluído' : 'Aula disponível'
    const copy = $('[data-complete-copy]')
    const notice = messages.get(item.day)
    copy.textContent = unavailable ? 'Aguarde a publicação da aula.' : busy ? 'Salvando seu progresso…' :
      notice?.message || (complete ? 'Progresso salvo. Toque novamente para desfazer.' : 'Marque como concluído para salvar seu progresso.')
    if (notice?.login) {
      const link = document.createElement('a')
      link.href = '/entrar?next=' + encodeURIComponent('/curso/rv30?day=' + item.day)
      link.textContent = 'Entrar novamente e voltar à aula'
      copy.append(' ', link)
    }
  }

  async function toggleComplete() {
    const day = selectedDay
    const item = CONTENT.find(value => value.day === day)
    if (!item || saving.has(day) || (serverMode && !item.available)) return
    const complete = !progressDays().includes(day)
    saving.add(day)
    renderCompletion(item)
    try {
      const result = await setProgressDay(day, complete)
      if (result?.ok) messages.delete(day)
      else messages.set(day, {
        message: result?.message || 'Não foi possível confirmar. Tente novamente.',
        login: ['SESSION_INVALID', 'AUTH_REQUIRED'].includes(result?.code)
      })
    } catch {
      messages.set(day, { message: 'Não foi possível confirmar. Confira a conexão e tente novamente.' })
    } finally {
      saving.delete(day)
      if (day === selectedDay) renderCompletion(item)
      renderSidebar()
      renderProgress()
    }
  }

  document.addEventListener('click', (event) => {
    // Links de secao devem rolar dentro da aula, sem refazer o carregamento
    // da rota reescrita /curso/rv30/dia/N nem alterar o dia selecionado.
    const sectionLink = event.target.closest('a[href^="#"]')
    if (sectionLink) {
      const id = sectionLink.getAttribute('href').slice(1)
      const target = id && document.getElementById(id)
      if (target) {
        event.preventDefault()
        target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })
        return
      }
    }
    const dayButton = event.target.closest('[data-select-day]')
    if (dayButton) selectDay(dayButton.dataset.selectDay)
    const tabTrigger = event.target.closest('[data-tab-trigger]')
    if (tabTrigger) selectTab(tabTrigger.dataset.tabTrigger)
    if (event.target.closest('[data-complete]')) toggleComplete()
    const index=CONTENT.findIndex(value=>value.day===selectedDay)
    if (event.target.closest('[data-prev]') && index>0) selectDay(CONTENT[index-1].day)
    if (event.target.closest('[data-next]') && index<CONTENT.length-1) selectDay(CONTENT[index+1].day)
    if (event.target.closest('[data-reset-demo]') && demoMode) {
      localStorage.removeItem(DEMO_PROGRESS_KEY)
      localStorage.removeItem(DEMO_COMMENTS_KEY)
      selectedDay = 0
      renderContent()
    }
  })

  $('[data-comment-form]')?.addEventListener('submit', (event) => {
    event.preventDefault()
    const field = event.currentTarget.elements.comment
    const result = addUserComment(selectedDay, field.value)
    if (!result?.ok) return
    field.value = ''
    renderComments(CONTENT.find(value=>value.day===selectedDay))
    field.focus()
  })

  if (demoMode) $('[data-reset-demo]')?.removeAttribute('hidden')
  $('[data-sidebar-toggle]')?.addEventListener('click', event => {
    const collapsed = document.querySelector('.course-shell').classList.toggle('is-sidebar-collapsed')
    const button = event.currentTarget
    button.setAttribute('aria-expanded', String(!collapsed))
    button.setAttribute('aria-label', collapsed ? 'Expandir navegação das aulas' : 'Recolher navegação das aulas')
    button.title = collapsed ? 'Expandir navegação das aulas' : 'Recolher navegação das aulas'
  })
  $('[data-day-picker]')?.addEventListener('change', (event) => selectDay(event.target.value))
  renderContent()
  window.RVCardio?.mount({ account, demoMode })

  // Primeiro acesso e opcional; nunca impede a leitura das aulas.
  // A sessao registra apenas um sinalizador, nao dados cardiacos.
  const welcome = $('[data-first-start]')
  if(welcome&&window.RVApi?.platformAdmin)document.querySelector('.rv-lesson-grid')?.after(welcome)
  if (welcome && account?.id && !demoMode) {
    const marker = 'rv30-welcome-shown-v1:' + account.id
    const profileKey = 'rv30-cardio-demo-v1:' + account.id
    const knownProfile = Boolean(localStorage.getItem(profileKey))
    let dismissed = false
    // Apenas o registro "boas-vindas exibidas", sem dados de saude.
    // Persistir entre visitas evita solicitar a avaliacao a cada login.
    try { dismissed = localStorage.getItem(marker) === '1' } catch {}
    welcome.hidden = knownProfile || dismissed
    const hideWelcome = () => {
      welcome.hidden = true
      try { localStorage.setItem(marker, '1') } catch {}
    }
    $('[data-first-cardio]')?.addEventListener('click', () => {
      hideWelcome()
      $('[data-cardio-section]')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })
      $('[data-cardio-section] [name=age]')?.focus({ preventScroll: true })
    })
    $('[data-first-skip]')?.addEventListener('click', () => {
      hideWelcome()
      $('[data-title]')?.focus?.()
    })
    document.addEventListener('rv30:cardio-calculated', hideWelcome)
  }
})()
