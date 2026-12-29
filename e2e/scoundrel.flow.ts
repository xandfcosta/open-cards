import type { Page } from 'playwright-core'
import { expect, it } from 'vitest'
import type { GameState } from '../src/scoundrel/engine'
import { giveUp, matchOf, openPage } from './browser'
import { playBest } from './scoundrel-turn'

const current = (page: Page) => matchOf<GameState>(page)

/** O que se vê: a carta parada em cada lugar da sala e a vida no coração. */
const tableSeen = (page: Page) =>
  page.evaluate(() => {
    const centre = (el: Element) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return { x: x + width / 2, y: y + height / 2 }
    }
    const cards = [...document.querySelectorAll('dungeon-table table-card')]
    const cardAt = (slot: Element) => {
      const place = centre(slot)
      const card = cards.find((el) => {
        const { x, y } = centre(el)
        return Math.hypot(x - place.x, y - place.y) <= 2
      })
      return card ? `${card.getAttribute('suit')}-${card.getAttribute('rank')}` : null
    }
    return {
      room: [...document.querySelectorAll('dungeon-table .room > div')].map(cardAt),
      health: Number(document.querySelector('.heart b')?.textContent),
    }
  })

const expectTableToMatch = async (page: Page) => {
  const { state } = await current(page)
  await expect
    .poll(() => tableSeen(page))
    .toEqual({ room: state.room.map((card) => card?.id ?? null), health: state.health })
}

it('joga do hub até o fim, com a mesa sempre igual ao motor, e revê a partida', async () => {
  const page = await openPage()
  await page.click('.poster[data-game="scoundrel"]')
  await page.click('.details .lead')
  await expectTableToMatch(page)
  while ((await current(page)).state.status === 'playing') {
    await playBest(page)
    if ((await current(page)).state.status === 'playing') await expectTableToMatch(page)
  }
  const { plays } = await current(page)
  await page.locator('.ending').waitFor()
  await page.click('.ending >> text=Rever')
  await expect.poll(() => page.textContent('.count')).toBe(`0 de ${plays}`)
})

it('recarregar continua a partida, e desistir pede dois toques e fica no histórico', async () => {
  const page = await openPage('#scoundrel')
  await playBest(page)
  const before = await current(page)
  await page.reload()
  expect(await current(page)).toEqual(before)
  await expectTableToMatch(page)

  await giveUp(page)
  await expect.poll(async () => (await current(page)).id).not.toBe(before.id)
  await expectTableToMatch(page)
  await page.evaluate(() => {
    location.hash = ''
  })
  await expect.poll(() => page.textContent('match-list strong')).toBe('Você desistiu')
})
