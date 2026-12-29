import type { Page } from 'playwright-core'
import { expect, it } from 'vitest'
import { qrShape } from '../src/components/qr-shape'
import { DESKTOP, giveUp, openPage } from './browser'
import { playTurn } from './regicide-turn'

declare global {
  interface Window {
    turnCalls: number
  }
}

const NAMES = ['Ana', 'Bia', 'Caio']
const PLAYS = 5

/** Encontrar a mesa depende dos servidores públicos. */
const MEETING = { timeout: 60_000 }

const sit = async (page: Page, name: string) => {
  await page.locator('.lobby form').waitFor(MEETING)
  await page.fill('.lobby input[name=player]', name)
  await page.click('.lobby form button')
}

/** O que a mesa mandou por último a este jogador. */
const seenBy = async (page: Page) => {
  const update = await page.evaluate(() => window.inspection.received.at(-1))
  if (update?.stage !== 'playing') throw new Error('Este jogador não está na partida')
  return { ...update.match, players: update.players.map(({ name }) => name) }
}

const inMatch = (page: Page) =>
  page.waitForFunction(
    () => window.inspection?.received.at(-1)?.stage === 'playing',
    null,
    MEETING,
  )

/** Todos estão na mesma jogada da mesma partida, cada um no próprio lugar. */
const expectSameMatch = async (pages: readonly Page[]) => {
  const place = async (page: Page) => {
    const { id, entries, players } = await seenBy(page)
    return { id, plays: entries.length, players }
  }
  await expect
    .poll(
      async () =>
        new Set((await Promise.all(pages.map(place))).map((p) => JSON.stringify(p))).size,
    )
    .toBe(1)
  for (const [index, page] of pages.entries()) {
    const { players, state } = await seenBy(page)
    expect(players[state.seat]).toBe(NAMES[index])
  }
}

/** Às vezes a mesa perde logo nas primeiras jogadas: quem a criou abre outra partida. */
const restartIfOver = async (host: Page) => {
  const { id, state } = await seenBy(host)
  if (state.status === 'playing') return
  await host.click('.ending >> text=Jogar de novo')
  await expect.poll(async () => (await seenBy(host)).id).not.toBe(id)
}

/** Conta os avisos da vez pela vibração, que só neles é uma sequência. */
const countCalls = async (page: Page) => {
  const count = () => {
    window.turnCalls = 0
    navigator.vibrate = (pattern) => {
      if (Array.isArray(pattern) && pattern.length === 3) window.turnCalls += 1
      return true
    }
  }
  await page.addInitScript(count)
  await page.evaluate(count)
}

const callsTo = (page: Page) => page.evaluate(() => window.turnCalls)

/** Quantas vezes a vez chegou a este jogador nas partidas que ele viu, sem contar a que continua. */
const turnsOf = async (page: Page) => {
  const seen = await page.evaluate(() =>
    window.inspection.received.flatMap((update) =>
      update.stage === 'playing' ? [update.match] : [],
    ),
  )
  const mine = seen.map(({ id, state }) => ({
    id,
    current: state.status === 'playing' && state.seat === state.current,
  }))
  return mine.filter(
    ({ id, current }, index) =>
      current && !(mine[index - 1]?.id === id && mine[index - 1]?.current),
  ).length
}

const expectOneCallPerTurn = async (pages: readonly Page[]) => {
  for (const page of pages)
    await expect.poll(() => callsTo(page)).toBe(await turnsOf(page))
}

/** Só o título de quem está na vez avisa. */
const expectTitles = async (pages: readonly Page[]) => {
  for (const page of pages) {
    const { seat, current, status } = (await seenBy(page)).state
    const mine = status === 'playing' && seat === current
    expect(await page.title()).toMatch(mine ? /.+ \| Regicide$/ : /^Regicide$/)
  }
}

/** Os diários que chegaram enquanto a partida ainda corria: revelariam as mãos. */
const leaked = (page: Page) =>
  page.evaluate(
    () =>
      window.inspection.received.filter(
        (update) =>
          update.stage === 'playing' &&
          update.match.state.status === 'playing' &&
          'journal' in update,
      ).length,
  )

it('três pessoas jogam pelo link, uma recarrega, e a mesa recomeça para todos', async () => {
  const host = await openPage('#regicide-table')
  await sit(host, 'Ana')
  const invited = () => host.getAttribute('.invite copy-link', 'link')
  await expect.poll(invited, MEETING).toContain('join')
  const invite = (await invited()) ?? ''
  expect(await host.getAttribute('qr-code path', 'd')).toBe(qrShape(invite).path)
  const link = new URL(invite).hash
  const guests = [await openPage(link, { viewport: DESKTOP }), await openPage(link)]
  for (const [index, guest] of guests.entries()) await sit(guest, NAMES[index + 1] ?? '')
  const pages = [host, ...guests]
  await Promise.all(pages.map(countCalls))
  for (const name of NAMES)
    await host.locator('.lobby', { hasText: name }).waitFor(MEETING)
  await host.click('.lobby .actions .primary')
  await Promise.all(pages.map(inMatch))
  await expectSameMatch(pages)
  await expectOneCallPerTurn(pages)

  for (let play = 0; play < PLAYS; play++) {
    const players = await Promise.all(
      pages.map(async (page) => (await seenBy(page)).state),
    )
    const index = players.findIndex(({ seat, current }) => seat === current)
    const [page, player] = [pages[index], players[index]]
    if (!page || !player) throw new Error('Ninguém está na vez')
    const plays = (await seenBy(host)).entries.length
    await playTurn(page, player)
    await expect.poll(async () => (await seenBy(host)).entries.length).toBe(plays + 1)
    await expectSameMatch(pages)
    await restartIfOver(host)
    await expectSameMatch(pages)
    await expectTitles(pages)
    await expectOneCallPerTurn(pages)
  }

  const [guest] = guests
  if (!guest) throw new Error('Faltou um convidado')
  const before = await seenBy(guest)
  await guest.reload()
  await inMatch(guest)
  expect(await seenBy(guest)).toEqual(before)
  await expectTitles(pages)
  // Tempo para um aviso repetido aparecer.
  await guest.waitForTimeout(2000)
  expect(await callsTo(guest)).toBe(0)

  await giveUp(host)
  await expect.poll(async () => (await seenBy(host)).id).not.toBe(before.id)
  await expectSameMatch(pages)
  expect(await Promise.all(guests.map(leaked))).toEqual([0, 0])
  await expect.poll(() => guest.textContent('.hint')).toContain('começou outra')
})
