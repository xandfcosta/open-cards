import type { Page } from 'playwright-core'
import { expect, it } from 'vitest'
import { giveUp, openPage, overflows } from './browser'
import { inMatch, inviteOf, MEETING, restartIfOver, seenBy, sit } from './regicide-room'
import { playTurn } from './regicide-turn'

const TV = { width: 1920, height: 1080 }
const NAMES = ['Ana', 'Bia']
const PLAYS = 5

/** As cartas de face para cima na TV, fora o inimigo e as já jogadas: seriam da mão de alguém. */
const secretsOn = async (tv: Page) => {
  const { state } = await seenBy(tv)
  const shown = await tv.evaluate(() =>
    [...document.querySelectorAll('castle-table table-card:not([face-down])')].map((el) =>
      el.getAttribute('aria-label'),
    ),
  )
  return shown.length - state.table.length - 1
}

it('a TV mostra a mesa, dois celulares jogam, e recarregar a TV não acaba com a partida', async () => {
  const tv = await openPage('#regicide-table', { viewport: TV })
  await tv.check('.modes [value=couch]')
  expect(await tv.isVisible('.lobby input[name=player]')).toBe(false)
  await tv.click('.lobby form button')
  const link = new URL(await inviteOf(tv)).hash

  const phones = [await openPage(link), await openPage(link)]
  for (const [index, phone] of phones.entries()) await sit(phone, NAMES[index] ?? '')
  for (const name of NAMES) await tv.locator('.lobby', { hasText: name }).waitFor(MEETING)
  // Quem se sentou primeiro começa pelo celular, sem ninguém ir até a TV.
  const leader = phones[0]
  if (!leader) throw new Error('Falta o celular da Ana')
  await expect.poll(() => tv.textContent('.lobby')).toContain('Ana começa pelo celular')
  expect(await phones[1]?.isVisible('.lobby .actions .primary')).toBe(false)
  await leader.click('.lobby .actions .primary')
  await Promise.all([tv, ...phones].map(inMatch))

  expect(await tv.isVisible('.orders')).toBe(false)
  for (const phone of phones) {
    expect(await phone.isVisible('.orders')).toBe(true)
    expect(await phone.isVisible('.players')).toBe(false)
    expect(await overflows(phone)).toBe(false)
  }

  const playOnce = async () => {
    const seats = await Promise.all(phones.map(async (p) => (await seenBy(p)).state))
    const index = seats.findIndex(({ seat, current }) => seat === current)
    const [phone, player] = [phones[index], seats[index]]
    if (!phone || !player) throw new Error('Ninguém está na vez')
    const { id, entries } = await seenBy(tv)
    await playTurn(phone, player)
    for (const page of [tv, ...phones])
      await expect
        .poll(async () => {
          const seen = await seenBy(page)
          return [seen.id, seen.entries.length]
        })
        .toEqual([id, entries.length + 1])
    expect((await seenBy(tv)).state.hand).toEqual([])
    await expect.poll(() => secretsOn(tv)).toBeLessThanOrEqual(0)
    await restartIfOver(leader)
  }

  for (let play = 0; play < PLAYS; play++) await playOnce()

  const before = await seenBy(tv)
  await tv.reload()
  await inMatch(tv)
  expect(await seenBy(tv)).toEqual(before)
  // Os celulares levam um instante para reencontrar a mesa.
  await expect
    .poll(() => tv.locator('.players [data-link=online]').count(), MEETING)
    .toBe(phones.length)
  await playOnce()

  const { id } = await seenBy(tv)
  await giveUp(leader)
  for (const page of [tv, ...phones])
    await expect.poll(async () => (await seenBy(page)).id).not.toBe(id)
})
