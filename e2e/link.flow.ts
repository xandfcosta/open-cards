import type { Page } from 'playwright-core'
import { expect, it } from 'vitest'
import { openPage } from './browser'
import { inMatch, inviteOf, MEETING, sit } from './regicide-room'

/**
 * A aba para de rodar, como num celular bloqueado: a conexão continua de pé, e ninguém responde.
 * Devolve como acordá-la.
 */
const sleep = async (page: Page) => {
  const devtools = await page.context().newCDPSession(page)
  await devtools.send('Debugger.enable')
  await devtools.send('Debugger.pause')
  return () => devtools.send('Debugger.disable')
}

const linkOf = (page: Page, name: string) =>
  page
    .locator('.players button', { hasText: name })
    .locator('.link')
    .getAttribute('data-link')

it('o card de cada jogador mostra se ele está conectado', async () => {
  const host = await openPage('#regicide-table')
  await sit(host, 'Ana')
  const link = new URL(await inviteOf(host)).hash
  const guest = await openPage(link)
  await sit(guest, 'Bia')
  await host.locator('.lobby', { hasText: 'Bia' }).waitFor(MEETING)
  await expect.poll(() => host.locator('.seats [data-link=online]').count()).toBe(2)
  await host.click('.lobby .actions .primary')
  await Promise.all([host, guest].map(inMatch))
  await expect.poll(() => linkOf(host, 'Bia')).toBe('online')

  const wakeGuest = await sleep(guest)
  await expect.poll(() => linkOf(host, 'Bia')).toBe('away')
  await wakeGuest()
  await expect.poll(() => linkOf(host, 'Bia')).toBe('online')

  // Quem conduz a mesa também pode sumir, e só os convidados notam.
  const wakeHost = await sleep(host)
  await expect.poll(() => linkOf(guest, 'Ana')).toBe('away')
  await wakeHost()
  await expect.poll(() => linkOf(guest, 'Ana')).toBe('online')
})
