import type { Locator, Page } from 'playwright-core'
import { expect } from 'vitest'
import {
  attackOf,
  type Enemy,
  type PlayingCard,
  strengthOf,
} from '../src/regicide/engine'

const RANKS: Readonly<Record<number, string>> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }

/** Dois Coringas são iguais na tela, então qualquer um serve. */
export const cardOnTable = (page: Page, { suit, value }: PlayingCard): Locator =>
  suit === null
    ? page.locator('castle-table table-card[suit="jester"]')
    : page.locator(
        `castle-table table-card[suit="${suit}"][rank="${RANKS[value] ?? value}"]`,
      )

interface Turn {
  readonly phase: string
  readonly hand: readonly PlayingCard[]
  readonly enemy: Enemy
}

/** As menores cartas que cobrem o ataque; nenhuma, se a mão não basta. */
const cover = (hand: readonly PlayingCard[], attack: number): PlayingCard[] => {
  const chosen: PlayingCard[] = []
  let total = 0
  for (const card of hand.filter(({ suit }) => suit !== null)) {
    if (total >= attack) break
    chosen.push(card)
    total += strengthOf(card)
  }
  return total >= attack ? chosen : []
}

/**
 * As cartas da mão ficam umas sobre as outras, e o clique do mouse cairia na de cima. Elas só
 * respondem depois de chegar à mão, então insiste até a carta subir.
 */
const choose = async (card: Locator): Promise<void> => {
  const tap = () =>
    card.evaluate((el) => {
      const isChosen = () => el.classList.contains('chosen')
      if (!isChosen()) el.querySelector('button')?.click()
      return isChosen()
    })
  await expect.poll(tap).toBe(true)
}

/** Joga pela tela a vez de quem está em `page`: a maior carta, ou as menores que cobrem o ataque. */
export const playTurn = async (
  page: Page,
  { phase, hand, enemy }: Turn,
): Promise<void> => {
  if (phase === 'choose-next') {
    await page.locator('[data-seat]:not([disabled])').first().click()
    return
  }
  const ordered = hand.toSorted((a, b) => strengthOf(a) - strengthOf(b))
  const chosen = phase === 'suffer' ? cover(ordered, attackOf(enemy)) : ordered.slice(-1)
  if (chosen.length === 0) {
    await page.click('.orders .quiet')
    return
  }
  for (const card of chosen) await choose(cardOnTable(page, card).first())
  await expect.poll(() => page.isEnabled('.orders .primary')).toBe(true)
  await page.click('.orders .primary')
}
