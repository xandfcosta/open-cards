import { describe, expect, it } from 'vitest'
import { card, seededRandom } from '../cards'
import { explainCard } from './card-help'
import { type GameState, isValidPlay, jester, newGame, type PlayingCard } from './engine'
import { seenFrom } from './seat'
import { toView } from './view'

const C = (value: number) => card('clubs', value)
const S = (value: number) => card('spades', value)
const D = (value: number) => card('diamonds', value)
const H = (value: number) => card('hearts', value)

const enemy = { card: S(11), damage: 0, spades: 0, immunityCancelled: false }

const solo = (hand: PlayingCard[], rest: Partial<GameState> = {}): GameState => ({
  ...newGame(1, seededRandom(1)),
  players: [{ hand, yieldedLastTurn: false }],
  enemy,
  ...rest,
})

const helpFor = (state: GameState, id: string, seat = 0): string => {
  const view = toView(seenFrom(seat, state, { id: 'partida', entries: [] }), [])
  const cards = [view.enemy.card, ...view.hand, ...view.table]
  const found = cards.find((c) => c.id === id)
  if (!found) return ''
  const help = explainCard(found, view, state.players.length === 1)
  return help ? [help.title, ...help.lines].join(' ') : ''
}

describe('explicação das cartas do Regicide', () => {
  it('diz o poder de cada naipe com o valor da carta', () => {
    const state = solo([C(4), D(1 + 5), H(7)])
    expect(helpFor(state, C(4).id)).toContain('de 4 para 8')
    expect(helpFor(state, D(6).id)).toContain('Compra até 6 cartas')
    expect(helpFor(state, H(7).id)).toContain('devolve até 7 cartas')
  })

  it('avisa que a imunidade do inimigo anula o poder', () => {
    expect(helpFor(solo([S(5)]), S(5).id)).toContain('O inimigo é imune a espadas')
    const open = solo([S(5)], { enemy: { ...enemy, immunityCancelled: true } })
    expect(helpFor(open, S(5).id)).toContain('tira 5 do ataque')
  })

  it('o tamanho do combo é o que o motor aceita', () => {
    for (let value = 2; value <= 10; value++) {
      const same = [C(value), S(value), D(value), H(value)]
      const size = same.filter((_c, i) => isValidPlay(same.slice(0, i + 1))).length
      const text = helpFor(solo(same), C(value).id)
      if (size > 1) expect(text).toContain(`até ${size} no total`)
      else expect(text).not.toContain('no total')
    }
  })

  it('o nobre vencido vale na mão o ataque que tinha', () => {
    expect(helpFor(solo([H(12)]), H(12).id)).toContain('Ataque 15')
  })

  it('ao sofrer dano, diz quanto a carta cobre', () => {
    const state = solo([H(12)], { phase: 'suffer' })
    expect(helpFor(state, H(12).id)).toContain('cobre 15 dos 10')
  })

  it('explica o inimigo com a vida e o ataque de agora', () => {
    const state = solo([], { enemy: { ...enemy, damage: 6 } })
    const text = helpFor(state, S(11).id)
    expect(text).toContain('Vida 14 de 20. Ataque 10.')
    expect(text).toContain('Com 14 de dano exato')
  })

  it('explica o Coringa e as cartas já jogadas', () => {
    const state = { ...newGame(3, seededRandom(1)), enemy, table: [S(5), jester(1)] }
    const players = state.players.map((p) => ({ ...p, hand: [jester(0)] }))
    expect(helpFor({ ...state, players }, jester(0).id)).toContain('quem joga em seguida')
    expect(helpFor(state, S(5).id)).toContain('Já foi jogada')
  })

  it('não explica uma carta que não está na mesa nem na mão', () => {
    const view = toView(seenFrom(0, solo([]), { id: 'partida', entries: [] }), [])
    const hidden = {
      id: 'hidden-1',
      suit: 'jester',
      rank: '',
      value: 0,
      name: '',
    } as const
    expect(explainCard(hidden, view, true)).toBeNull()
  })
})
