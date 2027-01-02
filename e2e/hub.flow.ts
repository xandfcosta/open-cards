import type { Page } from 'playwright-core'
import { describe, expect, it } from 'vitest'
import { DESKTOP, matchOf, openPage, overflows, PHONE } from './browser'
import { inviteOf } from './regicide-room'
import { playBest } from './scoundrel-turn'

const SIZES = [
  PHONE,
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 844, height: 390 },
  DESKTOP,
  { width: 1920, height: 1080 },
]

const go = (page: Page, hash: string) =>
  page.evaluate((next) => {
    location.hash = next
  }, hash)

/** Os botões de jogar aparecem inteiros, sem rolar para baixo nem para o lado. */
const expectReachable = async (page: Page, buttons: string) => {
  const inside = await page.locator(buttons).evaluateAll((all) =>
    all.map((button) => {
      const { top, right, bottom, left } = button.getBoundingClientRect()
      return top >= 0 && left >= 0 && right <= innerWidth && bottom <= innerHeight
    }),
  )
  expect(inside, buttons).toContain(true)
  expect(inside, buttons).not.toContain(false)
}

describe('hub', () => {
  it.each(SIZES)(
    'cabe em $width × $height, com o botão de jogar à vista',
    async (viewport) => {
      const page = await openPage('', { viewport })
      await page.locator('.hero .lead').waitFor()
      await expectReachable(page, '.hero .game-links a')
      expect(await overflows(page)).toBe(false)
      for (const game of ['scoundrel', 'regicide']) {
        await go(page, `#${game}-details`)
        await page.locator(`.details[data-game="${game}"] .lead`).waitFor()
        await expectReachable(page, '.details .game-links a')
        expect(await overflows(page)).toBe(false)
      }
    },
  )

  it('a barra leva às seções de qualquer página do catálogo, e continua à vista', async () => {
    const page = await openPage('#scoundrel', { viewport: PHONE })
    await playBest(page)
    await go(page, '#regicide-details')
    /** O título da seção está inteiro na tela, e não atrás da barra. */
    const inView = (section: string) =>
      page.locator(`${section} h2`).evaluate((title) => {
        const { top, bottom } = title.getBoundingClientRect()
        const bar = document.querySelector('.top-bar')?.getBoundingClientRect()
        return top >= (bar?.bottom ?? 0) && bottom <= innerHeight
      })
    await page.click('.top-bar >> text=Jogos')
    await expect.poll(() => inView('#games')).toBe(true)
    await page.click('.top-bar >> text=Partidas')
    await expect.poll(() => inView('#matches')).toBe(true)
    await go(page, '#regicide-details')
    await page.locator('.details').waitFor()
    await page.click('.top-bar >> text=Partidas')
    await page.locator('.hero').waitFor()
    await expect.poll(() => inView('#matches')).toBe(true)
    await page.click('.top-bar h1 a')
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
    expect(await page.locator('.top-bar .load').isVisible()).toBe(true)
  })

  it('leva às regras e de volta, e continua a partida que ficou pela metade', async () => {
    const page = await openPage()
    await page.click('.poster[data-game="regicide"]')
    await page.click('.rules-link')
    await page.click('.rules header a')
    await page.locator('.details[data-game="regicide"]').waitFor()

    await go(page, '#scoundrel')
    await playBest(page)
    await go(page, '')
    await expect.poll(() => page.textContent('.catalog')).toContain('faltam 43 cartas')
    await expect.poll(() => page.locator('match-list li').count()).toBe(1)
  })

  it('larga a mesa da TV e cria uma comum no lugar', async () => {
    const page = await openPage('#regicide-table')
    await page.check('.modes [value=couch]')
    await page.click('.lobby form button')
    const old = await inviteOf(page)

    await go(page, '')
    await page.click('.hero a:has-text("Nova mesa")')
    await page.click('.hero a:has-text("Encerrar a atual?")')
    await page.fill('.lobby input[name=player]', 'Ana')
    await page.click('.lobby form button')
    expect(await inviteOf(page)).not.toBe(old)
    await expect.poll(() => page.textContent('.seats')).toContain('Ana')

    // Na sala de espera também dá para desistir da mesa.
    await page.click('.lobby header a')
    await page.click('.leave-sheet >> text=Encerrar para todos')
    await page.locator('.hero').waitFor()
    await go(page, '#regicide-table')
    await page.locator('.lobby form').waitFor()
  })

  it('entra na mesa e sai dela sem recarregar, e o link continua valendo', async () => {
    const page = await openPage('#regicide-table')
    await page.fill('.lobby input[name=player]', 'Ana')
    await page.click('.lobby form button')
    const link = await inviteOf(page)
    await page.evaluate(() => document.documentElement.setAttribute('kept', ''))
    await page.click('.lobby header a')
    await page.click('.leave-sheet >> text=Ficar')
    expect(await page.isVisible('.seats')).toBe(true)
    for (let times = 0; times < 2; times++) {
      await page.click('.lobby header a')
      await page.click('.leave-sheet >> text=Sair e guardar a mesa')
      await page.locator('.hero').waitFor()
      await page.click('.hero .lead')
      expect(await inviteOf(page)).toBe(link)
      await expect.poll(() => page.textContent('.seats .you')).toContain('Ana')
    }
    expect(await page.locator('html[kept]').count()).toBe(1)
  })

  it('larga a partida sozinho e começa outra', async () => {
    const page = await openPage('#regicide')
    const { id } = await matchOf(page)
    await go(page, '')
    await page.click('.hero a:has-text("Nova partida sozinho")')
    await page.click('.hero a:has-text("Desistir da atual?")')
    await expect.poll(async () => (await matchOf(page)).id).not.toBe(id)
  })
})
