(() => {
  'use strict'

  const CONFIG = window.RV_COURSE_CONFIG


  const money = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value / 100)


  function setupPricing() {
    if (window.RVApi?.serverMode) { window.RVApi.applyPricing(); return }
    const course = CONFIG.courses.find((item) => item.id === 'rv30')
    if (!course) return
    const total = money(course.priceCents)
    const daily = money(course.dailyPriceCents)
    document.querySelectorAll('[data-price-total]').forEach((el) => { el.textContent = total })
    document.querySelectorAll('[data-price-daily]').forEach((el) => { el.textContent = daily })
  }

  function renderCatalog() {
    const grid = document.querySelector('[data-catalog-grid]')
    if (!grid) return

    const featured = CONFIG.courses.filter((course) => ['rv30', 'forca'].includes(course.id))
    grid.innerHTML = featured.map((course) => {
      const available = course.status === 'available'
      const verifiedPrice = window.RVApi?.serverMode ? window.RVApi.priceCents : course.priceCents
      const price = available && verifiedPrice
        ? `<strong>${money(verifiedPrice / course.totalDays)} por dia de programa</strong><small>${money(verifiedPrice)}${window.RVApi?.installmentPlan ? '' : ' · pagamento único'}</small>${window.RVApi?.installmentPlan ? '<small>Até 3x sem juros · a partir de 4x com juros</small>' : ''}<small>${course.accessDurationDays || 365} dias de acesso</small>`
        : '<strong>A confirmar</strong><small>Inscrições em preparação</small>'

      return `
        <article class="catalog-card ${available ? 'catalog-card--active' : ''}">
          <div class="catalog-card-top"><small>${course.eyebrow}</small>${available ? '<span>PROGRAMA DE 30 DIAS</span>' : '<span>EM PLANEJAMENTO</span>'}</div>
          <div class="catalog-card-title">${course.brand?.logoSquare ? `<img src="${course.brand.logoSquare}" alt="" width="62" height="62" loading="lazy" decoding="async">` : ''}<h3>${course.title}</h3></div>
          <p>${course.description}</p>
          <div class="catalog-card-bottom"><div>${price}</div>${available ? `<button type="button" class="button button--secondary" data-buy="${course.id}">Conhecer inscrição</button>` : '<span class="rv-catalog-upcoming">Ainda não disponível para contratação</span>'}</div>
        </article>
      `
    }).join('')
  }

  function salesReady(course) {
    if (!course || course.status !== 'available') return false
    if (window.RVApi?.serverMode) return window.RVApi.salesEnabled === true
    if (CONFIG.testMode === true) return true
    return CONFIG.salesEnabled === true &&
      CONFIG.productionAccessVerified === true &&
      typeof course.paymentUrl === 'string' &&
      /^https:\/\//.test(course.paymentUrl)
  }

  function updateSalesStatus() {
    const course = CONFIG.courses.find((item) => item.id === 'rv30')
    const enrollmentOpen = CONFIG.testMode !== true && salesReady(course)
    const enrollmentCopy = enrollmentOpen ? {
      '[data-sales-summary]': 'Inscrições disponíveis. Confira as condições do RV 30 antes de concluir a compra.',
      '[data-sales-label]': 'Inscrições disponíveis',
      '[data-sales-detail]': 'Consulte o equivalente diário e o valor total ao lado. O pagamento é feito pelo Mercado Pago.',
      '[data-sales-faq]': 'Você pode iniciar sua inscrição pelos botões desta página. O acesso ao programa depende da confirmação do pagamento.'
    } : {
      '[data-sales-summary]': 'Inscrições em preparação. A compra será disponibilizada após a liberação do programa.',
      '[data-sales-label]': 'Inscrições em preparação',
      '[data-sales-detail]': 'A compra será liberada após a preparação do checkout Mercado Pago e das aulas.',
      '[data-sales-faq]': 'As inscrições estão em preparação. O preço é R$ 499,00, pagamento único, com pagamento pela Mercado Pago e acesso por 365 dias após a aprovação. A compra será liberada quando o checkout e as aulas estiverem disponíveis.'
    }
    Object.entries(enrollmentCopy).forEach(([selector, message]) => {
      document.querySelectorAll(selector).forEach((element) => { element.textContent = message })
    })
    document.querySelectorAll('[data-buy]').forEach((button) => {
      const product = CONFIG.courses.find((item) => item.id === button.dataset.buy)
      if (salesReady(product)) {
        button.disabled = false
        button.textContent = 'Conhecer inscrição'
        return
      }
      button.disabled = true
      button.setAttribute('aria-label', 'Inscrições ainda não liberadas')
      button.textContent = 'Inscrições em preparação'
    })
  }

  function buy(courseId) {
    const course = CONFIG.courses.find((item) => item.id === courseId)
    if (!salesReady(course)) return

    window.RVAnalytics?.track('ViewContent', { content_ids: [course.id], content_name: course.title })
    const checkoutPath = course.slug ? `/checkout/${encodeURIComponent(course.slug)}` : `checkout.html?curso=${encodeURIComponent(course.id)}`
    window.location.assign(window.RVRoute?.resolve(checkoutPath) || checkoutPath)
  }

  function setupVideo() {
    const shell = document.getElementById('intro-video')
    if (!shell) return
    const url = CONFIG.introVideoUrl || shell.dataset.videoUrl || ''
    if (!url) return

    if (/youtube\.com|youtu\.be/.test(url)) {
      const id = url.match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{6,})/)?.[1]
      if (!id) return
      shell.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}" title="Apresentação do RV 30" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`
      return
    }

    if (/vimeo\.com/.test(url)) {
      const id = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1]
      if (!id) return
      shell.innerHTML = `<iframe src="https://player.vimeo.com/video/${id}" title="Apresentação do RV 30" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`
      return
    }

    const video = document.createElement('video')
    video.controls = true
    video.playsInline = true
    video.preload = 'metadata'
    video.src = url
    shell.replaceChildren(video)
  }

  function showToast(message) {
    const toast = document.querySelector('[data-toast]')
    if (!toast) return
    toast.textContent = message
    toast.classList.add('is-visible')
    window.clearTimeout(showToast.timer)
    showToast.timer = window.setTimeout(() => toast.classList.remove('is-visible'), 4200)
  }

  function setupNavigation() {
    const toggle = document.querySelector('[data-menu-toggle]')
    const menu = document.querySelector('[data-menu]')
    if (!toggle || !menu) return

    const header = toggle.closest('header')
    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open))
      document.body.classList.toggle('menu-open', open)
    }
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'))
    menu.addEventListener('click', (event) => {
      if (event.target.closest('a')) setOpen(false)
    })
    for (const eventName of ['focusin', 'pointerdown']) {
      document.addEventListener(eventName, (event) => {
        if (!header.contains(event.target) && toggle.getAttribute('aria-expanded') === 'true') setOpen(false)
      })
    }
    window.matchMedia('(max-width: 760px)').addEventListener('change', () => setOpen(false))
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false)
        toggle.focus()
      }
    })
  }

  function setupReveal() {
    const items = [...document.querySelectorAll('.reveal')]
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.08, rootMargin: '0px 0px -30px' })

    items.forEach((item) => observer.observe(item))
  }

  function setupBuyButtons() {
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-buy]')
      if (!button) return
      buy(button.dataset.buy)
    })
  }

  async function boot() {
    document.documentElement.classList.remove('no-js')
    document.documentElement.classList.add('js')
    setupNavigation()
    setupReveal()
    setupVideo()
    if (window.RVApi) await window.RVApi.ready
    setupPricing()
    renderCatalog()
    updateSalesStatus()
    setupBuyButtons()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else boot()
})()
