import type { Page } from 'playwright-core'
import { expect } from 'vitest'

/** Encontrar a mesa depende dos servidores públicos. */
export const MEETING = { timeout: 60_000 }

export const sit = async (page: Page, name: string) => {
  await page.locator('.lobby form').waitFor(MEETING)
  await page.fill('.lobby input[name=player]', name)
  await page.click('.lobby form button')
}

/** O que a mesa mandou por último a este jogador. */
export const seenBy = async (page: Page) => {
  const update = await page.evaluate(() => window.inspection.received.at(-1))
  if (update?.stage !== 'playing') throw new Error('Este jogador não está na partida')
  return { ...update.match, players: update.players.map(({ name }) => name) }
}

export const inMatch = (page: Page) =>
  page.waitForFunction(
    () => window.inspection?.received.at(-1)?.stage === 'playing',
    null,
    MEETING,
  )

/** O link que a antessala mostra. */
export const inviteOf = async (host: Page): Promise<string> => {
  const invited = () => host.getAttribute('.invite copy-link', 'link')
  await expect.poll(invited, MEETING).toContain('join')
  return (await invited()) ?? ''
}

/** Às vezes a mesa perde logo nas primeiras jogadas: quem a criou abre outra partida. */
export const restartIfOver = async (host: Page) => {
  const { id, state } = await seenBy(host)
  if (state.status === 'playing') return
  await host.click('.ending >> text=Jogar de novo')
  await expect.poll(async () => (await seenBy(host)).id).not.toBe(id)
}
