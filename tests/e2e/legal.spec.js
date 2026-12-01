'use strict'
// Páginas jurídicas, banner de cookies e componente de aceite no navegador.
const { test, expect } = require('@playwright/test')
const registry = require('../../assets/js/legal-documents.js')
const routes = [...registry.documents.map((doc) => [doc.path, doc]), ['/termos-de-uso', registry.get('termos-de-uso')], ['/politica-de-privacidade', registry.get('politica-de-privacidade')]]

test.describe('Documentos jurídicos', () => {
  for (const [route, doc] of routes) {
    test(`${route} abre sem login, com versão, data e índice`, async ({ page }) => {
      const errors = []
      page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
      page.on('pageerror', (error) => errors.push(error.message))
      const response = await page.goto(route)
      expect(response.status()).toBe(200)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(doc.title)
      await expect(page.locator('.legal-meta')).toContainText(doc.version)
      await expect(page.locator('.legal-meta time')).toHaveAttribute('datetime', doc.updatedAt)
      await expect(page.locator('.legal-status')).toContainText('Minuta em revisão')
      const toc = page.locator('.legal-toc a')
      expect(await toc.count()).toBeGreaterThan(4)
      expect(errors).toEqual([])
    })
  }

  test('sem rolagem horizontal de 320 a 1920 px e índice navegável', async ({ page }) => {
    for (const width of [320, 375, 390, 768, 1024, 1366, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      for (const doc of registry.documents) {
        await page.goto(doc.path)
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(overflow, `${doc.path} em ${width}px`).toBeLessThanOrEqual(0)
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/termos')
    await page.locator('.legal-toc a[href="/termos#atendimento"]').click()
    await expect(page.locator('#atendimento')).toBeInViewport()
  })

  test('teclado: link de pular conteúdo leva ao documento', async ({ page }) => {
    await page.goto('/privacidade')
    await page.keyboard.press('Tab')
    const skip = page.locator('.skip-link')
    await expect(skip).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#documento')).toBeFocused()
  })

  test('rodapés levam a todos os documentos existentes', async ({ page, request }) => {
    for (const origin of ['/', '/entrar', '/termos']) {
      await page.goto(origin)
      const hrefs = await page.locator('footer a[href^="/"]').evaluateAll((links) => links.map((a) => a.getAttribute('href')))
      for (const doc of registry.documents) expect(hrefs, `${origin} → ${doc.path}`).toContain(doc.path)
      for (const href of new Set(hrefs.map((h) => h.split('#')[0]))) expect((await request.get(href)).status(), href).toBe(200)
    }
  })
})

test.describe('Cookies', () => {
  test('banner com três opções de mesmo destaque; rejeitar não grava atribuição', async ({ page }) => {
    await page.goto('/?utm_source=campanha&gclid=abc')
    const banner = page.getByRole('region', { name: 'Cookies e armazenamento no navegador' })
    await expect(banner).toBeVisible()
    const buttons = banner.locator('.rv-consent-actions').first().getByRole('button')
    await expect(buttons).toHaveText(['Aceitar', 'Rejeitar', 'Personalizar'])
    const styles = await buttons.evaluateAll((items) => items.map((b) => { const s = getComputedStyle(b); return [s.backgroundColor, s.color, s.borderColor, s.fontWeight, s.fontSize].join('|') }))
    expect(new Set(styles).size, 'mesmo formato e destaque').toBe(1)
    expect(await page.evaluate(() => sessionStorage.getItem('rv-marketing-attribution-v6'))).toBeNull()
    await banner.getByRole('button', { name: 'Rejeitar itens opcionais' }).click()
    await expect(banner).toBeHidden()
    const stored = await page.evaluate(() => ({ consent: JSON.parse(localStorage.getItem('rv-consent-v1')), attribution: sessionStorage.getItem('rv-marketing-attribution-v6') }))
    expect(stored.consent.choices).toEqual({ attribution: false })
    expect(stored.attribution).toBeNull()
    await page.reload()
    await expect(page.locator('[data-consent-banner]')).toHaveCount(0)
  })

  test('login não abre o aviso automaticamente, mas mantém as preferências no rodapé', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/entrar?utm_source=email')
    await expect(page.locator('[data-consent-banner]')).toHaveCount(0)
    expect(await page.evaluate(() => sessionStorage.getItem('rv-marketing-attribution-v6'))).toBeNull()
    await page.getByRole('button', { name: 'Preferências de cookies' }).click()
    await expect(page.locator('[data-consent-banner]')).toBeVisible()
  })

  test('aviso compacto no celular: três botões em uma linha', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('/')
    const boxes = await page.locator('[data-consent-banner] .rv-consent-actions').first().getByRole('button').evaluateAll((items) => items.map((b) => b.getBoundingClientRect().top))
    expect(new Set(boxes.map(Math.round)).size).toBe(1)
    const height = await page.locator('[data-consent-banner]').evaluate((node) => node.getBoundingClientRect().height)
    expect(height).toBeLessThan(640 * 0.45)
  })

  test('aceitar grava a origem; personalizar começa desmarcado; preferências no rodapé', async ({ page }) => {
    await page.goto('/?utm_source=campanha')
    const banner = page.locator('[data-consent-banner]')
    await banner.getByRole('button', { name: 'Personalizar escolhas' }).click()
    const box = banner.getByRole('checkbox', { name: /Atribuição de campanhas/ })
    await expect(box).not.toBeChecked()
    await banner.getByRole('button', { name: 'Aceitar itens opcionais' }).click()
    expect(JSON.parse(await page.evaluate(() => sessionStorage.getItem('rv-marketing-attribution-v6')))).toEqual({ utm_source: 'campanha' })
    await page.getByRole('button', { name: 'Preferências de cookies' }).click()
    const reopened = page.locator('[data-consent-banner]')
    await expect(reopened.getByRole('checkbox', { name: /Atribuição de campanhas/ })).toBeChecked()
    await reopened.getByRole('checkbox', { name: /Atribuição de campanhas/ }).uncheck()
    await reopened.getByRole('button', { name: 'Salvar escolhas' }).click()
    expect(await page.evaluate(() => sessionStorage.getItem('rv-marketing-attribution-v6'))).toBeNull()
  })

  test('central de preferências na Política de Cookies', async ({ page }) => {
    await page.goto('/politica-de-cookies')
    await expect(page.locator('[data-consent-banner]')).toHaveCount(0)
    const center = page.locator('[data-consent-center]')
    await expect(center).toContainText('Nenhuma escolha registrada')
    const box = center.getByRole('checkbox', { name: /Atribuição de campanhas/ })
    await expect(box).not.toBeChecked()
    await box.check()
    await center.getByRole('button', { name: 'Salvar preferências' }).click()
    await expect(center.getByRole('status')).toContainText('itens opcionais permitidos')
    await center.getByRole('button', { name: 'Rejeitar opcionais' }).click()
    await expect(center.getByRole('status')).toContainText('somente itens necessários')
    await expect(box).not.toBeChecked()
  })
})

test('componente de aceite: caixas desmarcadas, marketing separado, versões no envio', async ({ page }) => {
  await page.goto('/termos')
  await page.addStyleTag({ url: '/assets/css/aceite.css' })
  await page.addScriptTag({ url: '/assets/js/legal-documents.js' })
  await page.addScriptTag({ url: '/assets/js/legal-acceptance.js' })
  await page.evaluate(() => { const div = document.createElement('div'); div.id = 'fixture'; document.querySelector('main').prepend(div); window.fixture = RVLegalAcceptance.mount(div, { priceCents: 49900, accessDays: 365 }) })
  const block = page.locator('#fixture')
  await expect(block).toContainText('R$ 499,00')
  await expect(block).toContainText('365 dias')
  await expect(block).toContainText('7 dias corridos')
  const boxes = block.getByRole('checkbox')
  await expect(boxes).toHaveCount(3)
  for (const box of await boxes.all()) await expect(box).not.toBeChecked()
  expect(await page.evaluate(() => window.fixture.reportValidity())).toBe(false)
  await expect(block.getByRole('alert')).toContainText('duas confirmações obrigatórias')
  await block.getByRole('checkbox', { name: /Termos de Uso/ }).check()
  await block.getByRole('checkbox', { name: /Termo de Ciência/ }).check()
  const payload = await page.evaluate(() => window.fixture.payload())
  expect(payload.groups).toEqual({ contrato: true, saude: true, aviso: true })
  expect(payload.marketingOptIn).toBe(false)
  expect(payload.documents.map((d) => d.id).sort()).toEqual(['politica-de-privacidade', 'politica-de-reembolso', 'termo-de-saude', 'termos-de-uso'])
  for (const doc of payload.documents) expect(doc.sha256).toBe(registry.get(doc.id).sha256)
  await expect(block.getByRole('link', { name: 'Política de Privacidade' })).toHaveAttribute('href', '/privacidade')
  await expect(block.locator('.rv-legal-draft')).toContainText('inscrições permanecem fechadas')
})
