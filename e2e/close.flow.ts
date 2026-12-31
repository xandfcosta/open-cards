import { expect, it } from 'vitest'
import { openPage } from './browser'
import { inMatch, inviteOf, MEETING, sit } from './regicide-room'

it('encerrar a mesa no meio da partida avisa os convidados, e o link deixa de valer', async () => {
  const host = await openPage('#regicide-table')
  await sit(host, 'Ana')
  const invite = await inviteOf(host)
  const guest = await openPage(new URL(invite).hash)
  await sit(guest, 'Bia')
  await host.locator('.lobby', { hasText: 'Bia' }).waitFor(MEETING)
  await host.click('.lobby .actions .primary')
  await Promise.all([host, guest].map(inMatch))

  await host.click('castle-table .menu-button')
  await host.click('dialog.menu >> text=Outros jogos')
  await host.click('.leave-sheet >> text=Encerrar para todos')
  await expect
    .poll(() => guest.textContent('.lobby'), MEETING)
    .toContain('Quem criou a mesa a encerrou.')
  // Tempo para a queda da sala aparecer, se fosse aparecer.
  await guest.waitForTimeout(7000)
  expect(await guest.textContent('.lobby')).not.toContain('A partida continua')

  await host.locator('.hero').waitFor()
  await host.evaluate(() => {
    location.hash = '#regicide-table'
  })
  await sit(host, 'Ana')
  expect(await inviteOf(host)).not.toBe(invite)
})
