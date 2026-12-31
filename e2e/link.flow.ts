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

/** Os navegadores dos fluxos estão na mesma máquina. */
const BY_WIFI = /^Conectado por Wi-Fi, \d+ ms$/

const linkTextOf = (page: Page, name: string) =>
  page
    .locator('.players button', { hasText: name })
    .locator('.link')
    .getAttribute('aria-label')

it('o card de cada jogador mostra se ele está conectado, por onde e em quanto tempo', async () => {
  const host = await openPage('#regicide-table')
  await sit(host, 'Ana')
  const link = new URL(await inviteOf(host)).hash
  const guest = await openPage(link)
  await sit(guest, 'Bia')
  await host.locator('.lobby', { hasText: 'Bia' }).waitFor(MEETING)
  await expect.poll(() => host.locator('.seats [data-link=online]').count()).toBe(2)
  // Todos veem o mesmo: a ligação de cada convidado, e quem é o anfitrião.
  for (const page of [host, guest]) {
    const cardOf = (name: string) =>
      page.locator('.seats li', { hasText: name }).textContent()
    await expect.poll(() => cardOf('Bia')).toMatch(/Wi-Fi\s*\d+ ms/)
    expect(await cardOf('Ana')).toMatch(/Anfitrião/)
  }
  await host.click('.lobby .actions .primary')
  await Promise.all([host, guest].map(inMatch))
  await expect.poll(() => linkOf(host, 'Bia')).toBe('online')
  await expect.poll(() => linkTextOf(host, 'Bia')).toMatch(BY_WIFI)
  await expect.poll(() => linkTextOf(guest, 'Você')).toMatch(BY_WIFI)
  expect(await linkTextOf(guest, 'Ana')).toBe('Conectado, anfitrião')

  const wakeGuest = await sleep(guest)
  await expect.poll(() => linkOf(host, 'Bia')).toBe('away')
  expect(await linkTextOf(host, 'Bia')).toBe('Sem conexão')
  await wakeGuest()
  await expect.poll(() => linkOf(host, 'Bia')).toBe('online')

  // Quem conduz a mesa também pode sumir, e só os convidados notam.
  const wakeHost = await sleep(host)
  await expect.poll(() => linkOf(guest, 'Ana')).toBe('away')
  await wakeHost()
  await expect.poll(() => linkOf(guest, 'Ana')).toBe('online')
})
