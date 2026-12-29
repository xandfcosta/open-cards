import type { Page } from 'playwright-core'
import { expect, it } from 'vitest'
import type { GameState as Castle } from '../src/regicide/engine'
import type { GameState as Dungeon } from '../src/scoundrel/engine'
import { matchOf, openPage, PHONE } from './browser'
import { playTurn } from './regicide-turn'
import { playBest } from './scoundrel-turn'

/** Quanto a última jogada fica à vista antes de a tela do fim a cobrir, em milissegundos. */
const watchEnding = (page: Page) =>
  page.evaluate(() => {
    const watch = { overAt: 0, seenFor: 0 }
    Object.assign(window, { watch })
    const look = () => {
      const state = window.inspection.matches.at(-1)?.moment.state as
        | { status: string }
        | undefined
      if (state && state.status !== 'playing' && !watch.overAt)
        watch.overAt = performance.now()
      if (document.querySelector('.ending:not([hidden])'))
        watch.seenFor = performance.now() - watch.overAt
      else requestAnimationFrame(look)
    }
    look()
  })

const expectLastPlayToBeSeen = async (page: Page) => {
  await page.locator('.ending').waitFor()
  const seenFor = () =>
    page.evaluate(
      () => (window as unknown as { watch: { seenFor: number } }).watch.seenFor,
    )
  await expect.poll(seenFor).toBeGreaterThan(900)
}

const CALM = { viewport: PHONE, reducedMotion: 'reduce' } as const

it('com movimento reduzido, o Scoundrel deixa ver a última jogada', async () => {
  const page = await openPage('#scoundrel', CALM)
  await matchOf(page)
  await watchEnding(page)
  while ((await matchOf<Dungeon>(page)).state.status === 'playing') await playBest(page)
  await expectLastPlayToBeSeen(page)
})

it('com movimento reduzido, o Regicide deixa ver a última jogada', async () => {
  const page = await openPage('#regicide-details', CALM)
  await page.click('text=Jogar sozinho')
  await matchOf(page)
  await watchEnding(page)
  for (;;) {
    const { state, plays } = await matchOf<Castle>(page)
    if (state.status !== 'playing') break
    await playTurn(page, { ...state, hand: state.players[0]?.hand ?? [] })
    await expect.poll(async () => (await matchOf(page)).plays).toBe(plays + 1)
  }
  await expectLastPlayToBeSeen(page)
})
