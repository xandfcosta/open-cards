import type { Page } from 'playwright-core'
import { expect, it } from 'vitest'
import { attackOf, type GameState, healthOf } from '../src/regicide/engine'
import { matchOf, openPage } from './browser'
import { cardOnTable, playTurn } from './regicide-turn'

const current = (page: Page) => matchOf<GameState>(page)

/** A mão e o inimigo estão na mesa uma vez cada, e a placa mostra os números do motor. */
const expectTableToMatch = async (page: Page) => {
  const { enemy, players } = (await current(page)).state
  for (const card of [...(players[0]?.hand ?? []), enemy.card])
    await expect.poll(() => cardOnTable(page, card).count(), { message: card.id }).toBe(1)
  const plate = async (part: string) =>
    Number(await page.textContent(`duel-plate .${part} b`))
  await expect.poll(() => plate('attack')).toBe(attackOf(enemy))
  await expect.poll(() => plate('health')).toBe(healthOf(enemy) - enemy.damage)
}

it('joga sozinho até o fim, com a mesa sempre igual ao motor', async () => {
  const page = await openPage('#regicide-details')
  await page.click('text=Jogar sozinho')
  await expectTableToMatch(page)
  for (;;) {
    const { state, plays } = await current(page)
    if (state.status !== 'playing') break
    await playTurn(page, { ...state, hand: state.players[0]?.hand ?? [] })
    await expect.poll(async () => (await current(page)).plays).toBe(plays + 1)
    if ((await current(page)).state.status === 'playing') await expectTableToMatch(page)
  }
  await page.locator('.ending').waitFor()
  const { id } = await current(page)
  await page.click('.ending >> text=Jogar de novo')
  await expect.poll(async () => (await current(page)).id).not.toBe(id)
  await expectTableToMatch(page)
})
