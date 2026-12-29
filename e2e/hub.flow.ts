import type { Page } from 'playwright-core'
import { describe, expect, it } from 'vitest'
import { DESKTOP, openPage, overflows, PHONE } from './browser'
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
})
