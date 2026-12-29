import { describe, expect, it } from 'vitest'
import { card, seededRandom } from '../cards'
import { startMatch } from '../journal'
import { botCommand } from './bot'
import { freshEnemy, jester, type PlayingCard, rulesFor } from './engine'
import { type SeatState, seenFrom } from './seat'

const seen = (change: Partial<SeatState>): SeatState => {
  const { journal, moment } = startMatch(rulesFor(2), 'x', seededRandom(1))
  return { ...seenFrom(0, moment.state, journal).state, ...change }
}
const jack = freshEnemy(card('hearts', 11))
const ids = (...cards: PlayingCard[]) => cards.map(({ id }) => id)

describe('bot', () => {
  it.each([2, 3, 4])('joga partidas inteiras de %i, sem pedido recusado', (count) => {
    let defeated = 0
    for (let seed = 0; seed < 60; seed++) {
      const match = startMatch(rulesFor(count), 'x', seededRandom(seed))
      while (match.moment.state.status === 'playing') {
        const { state } = match.moment
        const player = state.current
        const command = botCommand(seenFrom(player, state, match.journal).state)
        expect(match.send({ player, command })).toEqual({ ok: true })
        expect(match.journal.entries.length).toBeLessThan(500)
      }
      const { status, castle } = match.moment.state
      defeated += status === 'won' ? 12 : 11 - castle.length
    }
    // Um bot que só atrapalhasse cairia nos primeiros nobres.
    expect(defeated / 60).toBeGreaterThan(3)
  })

  it('derrota com o valor exato, em vez de gastar mais', () => {
    const hand = [card('diamonds', 10), card('spades', 5), card('diamonds', 9)]
    const enemy = { ...jack, damage: 15 }
    expect(botCommand(seen({ hand, enemy }))).toEqual({
      type: 'play',
      cardIds: ids(card('spades', 5)),
    })
  })

  it('cobre o ataque com a menor sobra', () => {
    const hand = [card('clubs', 9), card('clubs', 6), card('spades', 4), jester(1)]
    const state = seen({ hand, enemy: jack, phase: 'suffer' })
    expect(botCommand(state)).toEqual({
      type: 'discard',
      cardIds: ids(card('clubs', 6), card('spades', 4)),
    })
  })

  it('não ataca se depois não consegue se defender', () => {
    const hand = [card('clubs', 4), card('diamonds', 6)]
    const players = [2, 7].map((cardCount) => ({ cardCount, yieldedLastTurn: false }))
    expect(botCommand(seen({ hand, enemy: jack, players }))).toEqual({ type: 'yield' })
  })

  it('depois do Coringa, chama quem tem mais cartas', () => {
    const players = [2, 6].map((cardCount) => ({ cardCount, yieldedLastTurn: false }))
    expect(botCommand(seen({ players, phase: 'choose-next' }))).toEqual({
      type: 'choose-next',
      player: 1,
    })
  })
})
