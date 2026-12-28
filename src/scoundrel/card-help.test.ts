import { describe, expect, it } from 'vitest'
import { type Card, card, seededRandom } from '../cards'
import { explainCard } from './card-help'
import { type GameState, newGame } from './engine'
import { toView } from './view'

const C = (value: number) => card('clubs', value)
const D = (value: number) => card('diamonds', value)
const H = (value: number) => card('hearts', value)

const helpFor = (changes: Partial<GameState>, { id }: Card): string => {
  const state = { ...newGame(seededRandom(1)), ...changes }
  const view = toView({ state, events: [] }, { id: 'partida', entries: [[]] })
  const cards = [
    ...view.room.map((slot) => slot.card),
    view.weapon,
    ...view.slain,
    ...view.discardTop,
  ]
  const found = cards.find((c) => c.id === id)
  if (!found) throw new Error(`${id} não está à vista`)
  const { title, lines } = explainCard(found, view)
  return [title, ...lines].join(' ')
}

const only = (c: Card) => [c, null, null, null]

describe('explicação das cartas do Scoundrel', () => {
  it('diz o que cada escolha contra o monstro custa agora', () => {
    const text = helpFor({ room: only(C(9)), weapon: { card: D(5), slain: [] } }, C(9))
    expect(text).toContain('Ceifador 9 de paus')
    expect(text).toContain('Com a arma: −4 de vida.')
    expect(text).toContain('Mãos nuas: −9 de vida.')
  })

  it('avisa quando a arma não alcança o monstro', () => {
    const text = helpFor(
      { room: only(C(9)), weapon: { card: D(5), slain: [C(7)] } },
      C(9),
    )
    expect(text).toContain('Sua arma não alcança este')
  })

  it('sem arma, não fala de alcance', () => {
    expect(helpFor({ room: only(C(9)) }, C(9))).not.toContain('Sua arma')
  })

  it('avisa que a segunda poção do turno não faz efeito', () => {
    const text = helpFor({ room: only(H(6)), potionUsedThisTurn: true }, H(6))
    expect(text).toContain('Descartar: já bebeu neste turno.')
  })

  it('só fala em descartar a arma atual quando há uma', () => {
    expect(helpFor({ room: only(D(4)) }, D(4))).not.toContain('descarta a arma')
    const armed = { room: only(D(4)), weapon: { card: D(5), slain: [] } }
    expect(helpFor(armed, D(4))).toContain('descarta a arma atual')
  })

  it('explica a arma equipada, os mortos por ela e o descarte', () => {
    const state = { weapon: { card: D(5), slain: [C(7)] }, discard: [H(3)] }
    expect(helpFor(state, D(5))).toContain('Alcança até 6.')
    expect(helpFor(state, C(7))).toContain('Morto com a arma')
    expect(helpFor(state, H(3))).toContain('No descarte')
  })
})
