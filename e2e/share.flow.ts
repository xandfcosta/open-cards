import type { Page } from 'playwright-core'
import { expect, it } from 'vitest'
import type { GameState } from '../src/scoundrel/engine'
import { giveUp, matchOf, openPage } from './browser'
import { inMatch, inviteOf, MEETING, seenBy, sit } from './regicide-room'
import { playTurn } from './regicide-turn'
import { playBest } from './scoundrel-turn'

/** A imagem que sai do botão, como endereço `data:`, para atravessar de um navegador a outro. */
const shareFrom = async (page: Page, button: string): Promise<string> => {
  await page.click(button)
  const shown = page.locator('.share-sheet[open] img[src]')
  await shown.waitFor()
  const image = await shown.evaluate(async (img: HTMLImageElement) => {
    const blob = await (await fetch(img.src)).blob()
    return new Promise<string>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.readAsDataURL(blob)
    })
  })
  await page.click('.share-sheet[open] >> text=Voltar')
  return image
}

/** Mensageiros diminuem a imagem e a gravam de novo com perda. */
const squeezed = (page: Page, image: string): Promise<string> =>
  page.evaluate(async (address) => {
    const bitmap = await createImageBitmap(await (await fetch(address)).blob())
    const canvas = document.createElement('canvas')
    canvas.width = 800
    canvas.height = 1000
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, 800, 1000)
    return canvas.toDataURL('image/jpeg', 0.6)
  }, image)

/** Escolhe a imagem no catálogo, como a pessoa faria na galeria. */
const openIn = async (page: Page, image: string): Promise<void> => {
  await page.click('.top-bar .load')
  expect(await page.isVisible('open-image dialog label')).toBe(true)
  await page
    .locator('open-image input')
    .evaluate(async (input: HTMLInputElement, address) => {
      const files = new DataTransfer()
      files.items.add(new File([await (await fetch(address)).blob()], 'partida'))
      input.files = files.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    }, image)
}

const COUNT = '.keys .count'

it('a imagem de uma partida, mesmo comprimida, abre em outro aparelho, que só assiste', async () => {
  const page = await openPage('#scoundrel')
  while ((await matchOf<GameState>(page)).state.status === 'playing') await playBest(page)
  const { plays } = await matchOf<GameState>(page)
  await page.locator('.ending').waitFor()
  await expect.poll(() => page.locator('.ending match-summary dd').count()).toBe(6)
  const image = await shareFrom(page, '.ending share-match > button')

  const other = await openPage()
  await openIn(other, await squeezed(other, image))
  await expect.poll(() => other.textContent(COUNT)).toBe(`0 de ${plays}`)
  expect(await other.locator('.deck .erase').isVisible()).toBe(false)
  await other.click('.deck .back')
  await other.locator('open-image').waitFor()
  expect(await other.locator('match-list li').count()).toBe(0)
})

it('a partida passada se compartilha direto da lista, e a sem fim não', async () => {
  const page = await openPage('#scoundrel')
  await playBest(page)
  await page.evaluate(() => {
    location.hash = ''
  })
  await page.locator('match-list li').waitFor()
  expect(await page.locator('match-list li > button').isVisible()).toBe(false)

  await page.evaluate(() => {
    location.hash = '#scoundrel'
  })
  const { id, plays } = await matchOf<GameState>(page)
  await giveUp(page)
  await expect.poll(async () => (await matchOf<GameState>(page)).id).not.toBe(id)
  await page.evaluate(() => {
    location.hash = '#scoundrel-details'
  })
  const image = await shareFrom(page, 'match-list li > button')
  await expect.poll(() => page.locator('share-match').count()).toBe(0)

  const other = await openPage()
  await openIn(other, image)
  // Desistir também conta como jogada.
  await expect.poll(() => other.textContent(COUNT)).toBe(`0 de ${plays + 1}`)
})

it('uma imagem sem partida diz o que fazer', async () => {
  const page = await openPage()
  const said = () => page.textContent('open-image [role=alert]')

  const blank = await page.evaluate(() => document.createElement('canvas').toDataURL())
  await openIn(page, blank)
  await expect.poll(said).toContain('Não achei uma partida')
})

it('quem foi convidado compartilha a partida da mesa, sem o nome de ninguém', async () => {
  const host = await openPage('#regicide-table')
  await sit(host, 'Ana')
  const guest = await openPage(new URL(await inviteOf(host)).hash)
  await sit(guest, 'Bia')
  await host.locator('.lobby', { hasText: 'Bia' }).waitFor(MEETING)
  await host.click('.lobby .actions .primary')
  await Promise.all([inMatch(host), inMatch(guest)])
  for (;;) {
    const seen = [await seenBy(host), await seenBy(guest)] as const
    const plays = seen[0].entries.length
    if (seen[0].state.status !== 'playing') break
    const mine = seen[0].state.seat === seen[0].state.current
    await playTurn(mine ? host : guest, seen[mine ? 0 : 1].state)
    for (const page of [host, guest])
      await expect.poll(async () => (await seenBy(page)).entries.length).toBe(plays + 1)
  }
  for (const page of [host, guest]) {
    await page.locator('.ending').waitFor()
    await expect.poll(() => page.locator('.ending .foes li').count()).toBe(12)
  }
  // Quem conduz some e volta, e a mesa se redesenha: o cartaz aberto continua ali.
  await guest.click('.ending share-match > button')
  await guest.locator('.share-sheet[open] img[src]').waitFor()
  await host.reload()
  await inMatch(host)
  await guest.waitForTimeout(3000)
  expect(await guest.locator('.share-sheet[open] img[src]').count()).toBe(1)
  await guest.click('.share-sheet[open] >> text=Voltar')
  const image = await shareFrom(guest, '.ending share-match > button')
  const plays = (await seenBy(guest)).entries.length - 1

  const other = await openPage()
  await openIn(other, image)
  await expect.poll(() => other.textContent(COUNT)).toBe(`0 de ${plays}`)
  const text = await other.textContent('match-player')
  expect(text).toContain('Jogador 2')
  expect(text).not.toMatch(/Ana|Bia/)
})
