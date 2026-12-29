import type { Page } from 'playwright-core'
import { expect, it } from 'vitest'
import { giveUp, openPage } from './browser'
import { inMatch, inviteOf, MEETING, seenBy, sit } from './regicide-room'
import { playTurn } from './regicide-turn'

const bots = (page: Page) => page.locator('.players button', { hasText: '(bot)' }).count()

/** O bot espera um tempo antes de assumir, e outro antes de cada jogada. */
const BOT = { timeout: 45_000 }

it('um bot joga por quem saiu, e a mesa espera gente quando sobra um', async () => {
  const host = await openPage('#regicide-table')
  await sit(host, 'Ana')
  const link = new URL(await inviteOf(host)).hash
  const guest = await openPage(link)
  await sit(guest, 'Bia')
  await host.locator('.lobby', { hasText: 'Bia' }).waitFor(MEETING)
  await host.click('.lobby .actions .primary')
  await Promise.all([host, guest].map(inMatch))

  // A Bia sai para o hub, e um bot assume o lugar dela.
  await guest.evaluate(() => {
    location.hash = ''
  })
  await expect.poll(() => bots(host), BOT).toBe(1)
  const { id } = await seenBy(host)
  const plays = async () => (await seenBy(host)).entries.length
  for (let turn = 0; turn < 3; turn++) {
    const { state } = await seenBy(host)
    if (state.status !== 'playing') break
    const before = await plays()
    if (state.current === state.seat) await playTurn(host, state)
    await expect.poll(plays, BOT).toBeGreaterThan(before)
  }

  // Quando ela volta, retoma a própria mão.
  await guest.evaluate((hash) => {
    location.hash = hash
  }, link)
  await inMatch(guest)
  await expect.poll(() => bots(host), BOT).toBe(0)
  expect((await seenBy(guest)).id).toBe(id)

  // Ela sai de vez. Recomeçar sozinho não faz sentido, então a mesa volta a esperar gente.
  await guest.close()
  await expect.poll(() => bots(host), BOT).toBe(1)
  if ((await seenBy(host)).state.status === 'playing') await giveUp(host)
  else await host.click('.ending >> text=Jogar de novo')
  await host.locator('.invite qr-code').waitFor()
  await expect.poll(() => host.textContent('.seats')).not.toContain('Bia')

  const late = await openPage(link)
  await sit(late, 'Caio')
  await host.locator('.lobby', { hasText: 'Caio' }).waitFor(MEETING)
  await host.click('.lobby .actions .primary')
  await inMatch(late)
  expect((await seenBy(host)).id).not.toBe(id)
})
