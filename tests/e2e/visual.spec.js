'use strict'
const { test, expect } = require('@playwright/test')
const fs = require('node:fs')
const path = require('node:path')

test('gera capturas desktop e mobile para revisão visual por comparação', async ({ page }) => {
  const folder = path.resolve(__dirname, '../../output/qa-previews')
  fs.mkdirSync(folder, { recursive: true })
  const configs = [
    { label: 'desktop', width: 1440, height: 900 },
    { label: 'mobile', width: 390, height: 844 }
  ]
  for (const view of configs) {
    await page.setViewportSize({ width: view.width, height: view.height })
    for (const screen of [
      { name: 'landing', url: '/', ready: '#hero-title' },
      { name: 'checkout', url: '/checkout/rv30', ready: '[data-checkout-form]' },
      { name: 'aluno', url: '/curso/rv30?demo=1', ready: '[data-course-video]' }
    ]) {
      await page.goto(screen.url)
      await expect(page.locator(screen.ready)).toBeVisible()
      if (screen.name === 'checkout') {
        const nameColor = await page.locator('.portal-header .course-brand strong').evaluate(e => getComputedStyle(e).color)
        expect(nameColor).toBe('rgb(243, 248, 252)')
        const contrasts = await page.locator('.checkout-card h1 em, .order-product strong, .order-lines p span, .order-lines p strong, .order-daily-note, .order-card .tiny-note, .secure-note strong').evaluateAll(elements => {
          const luminance = rgb => rgb.map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((sum, x, i) => sum + x * [.2126, .7152, .0722][i], 0)
          const surface = luminance([21, 43, 61])
          return elements.filter(el => el.getClientRects().length).map(el => {
            const rgb = getComputedStyle(el).color.match(/[\d.]+/g).slice(0, 3).map(Number)
            const text = luminance(rgb)
            return { label: el.textContent.trim().slice(0, 45), ratio: (Math.max(text, surface) + .05) / (Math.min(text, surface) + .05) }
          })
        })
        expect(contrasts.length).toBeGreaterThan(4)
        for (const item of contrasts) expect(item.ratio, item.label).toBeGreaterThanOrEqual(4.5)
      }
      await page.locator('body').evaluate(() => document.fonts?.ready)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(overflow, screen.name + '-' + view.label).toBeLessThanOrEqual(1)
      await page.screenshot({
        path: path.join(folder, screen.name + '-' + view.label + '.png'),
        fullPage: false,
        animations: 'disabled'
      })
    }
  }
})

test('RV30: revisão responsiva da conclusão e da calculadora', async ({page}) => {
  const folder = path.resolve(__dirname, '../../output/qa-previews')
  fs.mkdirSync(folder,{recursive:true})
  await page.goto('/curso/rv30?demo=1&day=2')
  await page.locator('[data-complete]').click()
  await expect(page.locator('[data-complete]')).toHaveAttribute('aria-pressed','true')
  await page.fill('[data-cardio-form] [name=age]','58')
  await page.fill('[data-cardio-form] [name=resting]','65')
  await page.selectOption('[data-cardio-form] [name=level]','treinado5')
  await page.click('[data-cardio-form] button[type=submit]')
  await expect(page.locator('[data-cardio-limits]')).toContainText('137,8 bpm')
  for (const [width,height] of [[320,700],[375,812],[390,844],[430,932],[768,1024],[1024,768],[1366,768],[1440,900],[1920,1080]]) {
    await page.setViewportSize({width,height})
    if ([390,768,1366,1440,1920].includes(width)) {
      await page.locator('[data-cardio-results]').evaluate(el=>el.scrollIntoView({block:'center'}))
      await page.screenshot({path:path.join(folder,'cardio-'+width+'.png'),animations:'disabled'})
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),String(width)).toBeLessThanOrEqual(1)
  }
})
