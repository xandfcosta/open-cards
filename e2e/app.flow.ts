import type { Page } from 'playwright-core'
import { build, preview } from 'vite'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { openPage, overflows } from './browser'

const PORT = 5198
/** Numa subpasta, para nenhum endereço partir da raiz sem ninguém notar. */
const BASE = '/open-cards/'
const SITE = `http://127.0.0.1:${PORT}${BASE}`

const folderOf = (version: string) => `node_modules/.app-flow/${version}`

/** O service worker só existe no build. Cada versão muda só a página. */
const publish = (version: string) =>
  build({
    logLevel: 'silent',
    build: { outDir: folderOf(version), emptyOutDir: true },
    plugins: [
      {
        name: 'version-mark',
        transformIndexHtml: (html) =>
          html.replace('<html', `<html data-version="${version}"`),
      },
    ],
  })

let closeSite: (() => Promise<void>) | null = null

/** Sem ninguém no endereço, é como estar sem internet. */
const goDown = async () => {
  await closeSite?.()
  closeSite = null
}

const serve = async (version: string) => {
  await goDown()
  const server = await preview({
    base: BASE,
    logLevel: 'silent',
    build: { outDir: folderOf(version) },
    preview: { port: PORT, strictPort: true },
  })
  closeSite = () => server.close()
}

/** Abre o site e espera ele ficar guardado neste navegador. */
const openApp = async () => {
  const page = await openPage(SITE)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  return page
}

const go = (page: Page, hash: string) =>
  page.evaluate((next) => {
    location.hash = next
  }, hash)

const versionOf = (page: Page) => page.getAttribute('html', 'data-version')

beforeAll(async () => {
  // Rodando pelo Vitest, o Vite acharia que é o ambiente de teste.
  vi.stubEnv('NODE_ENV', 'production')
  await publish('one')
  await publish('two')
  vi.unstubAllEnvs()
})

afterEach(goDown)

describe('aplicativo', () => {
  it('sem internet, abre e joga sozinho, e diz por que a mesa não abre', async () => {
    await serve('one')
    const page = await openApp()
    await goDown()
    await page.context().setOffline(true)
    await page.reload()

    await page.click('.poster[data-game="scoundrel"]')
    await page.click('.details .lead')
    await expect.poll(() => page.locator('table-card.playable button').count()).toBe(4)
    await page.reload()
    await expect.poll(() => page.locator('table-card.playable button').count()).toBe(4)
    await page.click('.menu-button')
    await page.click('dialog.menu >> text=Transmitir')
    await expect
      .poll(() => page.locator('dialog.menu [role=status]').allTextContents())
      .toContainEqual(expect.stringContaining('sem internet'))

    await go(page, '#regicide')
    await page.locator('duel-plate').waitFor()

    await go(page, '#regicide-table')
    await expect
      .poll(() => page.textContent('.lobby'))
      .toContain('Você está sem internet')
    await page.context().setOffline(false)
    await expect.poll(() => page.textContent('.lobby')).not.toContain('sem internet')
  })

  it('avisa da versão nova só no hub, e troca quando a pessoa aceita', async () => {
    await serve('one')
    const page = await openApp()
    await go(page, '#scoundrel')
    await expect.poll(() => page.locator('table-card.playable button').count()).toBe(4)

    await serve('two')
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      await registration.update()
    })
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const { waiting } = await navigator.serviceWorker.ready
          return waiting !== null
        }),
      )
      .toBe(true)
    expect(await page.locator('.new-version').count()).toBe(0)
    // Recarregar no meio da partida continua na versão em que ela começou.
    await page.reload()
    expect(await versionOf(page)).toBe('one')

    await go(page, '')
    await page.click('.new-version button')
    await expect.poll(() => versionOf(page).catch(() => '')).toBe('two')
    expect(await page.isVisible('.new-version')).toBe(false)
    await expect.poll(() => page.evaluate(() => caches.keys())).toHaveLength(1)
    await expect.poll(() => page.textContent('.catalog')).toContain('faltam 44 cartas')
  })

  it('oferece a instalação quando o navegador permite, e a explica no iPhone', async () => {
    const page = await openPage()
    await page.locator('.hero .lead').waitFor()
    expect(await page.isVisible('.install')).toBe(false)
    await page.evaluate(() => {
      const invitation = new Event('beforeinstallprompt')
      Object.assign(invitation, {
        prompt: async () => {
          document.title = 'convidou'
        },
      })
      dispatchEvent(invitation)
    })
    await page.click('.install')
    await expect.poll(() => page.title()).toBe('convidou')
    await expect.poll(() => page.isVisible('.install')).toBe(false)

    const iphone = await openPage('', {
      viewport: { width: 320, height: 568 },
      hasTouch: true,
    })
    await iphone.addInitScript(() => {
      Object.defineProperty(navigator, 'standalone', { value: false })
    })
    await iphone.reload()
    await iphone.click('.install')
    await expect
      .poll(() => iphone.textContent('.install-help'))
      .toContain('Tela de Início')
    expect(await overflows(iphone)).toBe(false)
    await iphone.click('.install-help button')
    expect(await iphone.isVisible('.install-help')).toBe(false)
  })
})
