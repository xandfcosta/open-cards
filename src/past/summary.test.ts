import { describe, expect, it } from 'vitest'
import { card, seededRandom } from '../cards'
import type { Journal } from '../journal'
import { type GameEvent as CastleEvent, rulesFor } from '../regicide/engine'
import { regicideSummary } from '../regicide/summary'
import { buildDeck, type GameEvent } from '../scoundrel/engine'
import { scoundrelSummary } from '../scoundrel/summary'

const factOf = (facts: readonly { name: string; value: string }[], name: string) =>
  facts.find((fact) => fact.name === name)?.value

const dungeonWith = (...plays: GameEvent[][]): Journal<GameEvent> => ({
  id: 'x',
  entries: [[{ type: 'game-started', dungeon: buildDeck() }], ...plays],
})

describe('a conta de uma partida de Scoundrel', () => {
  it('soma o dano, a cura e as salas evitadas, e diz quem deu o último golpe', () => {
    const { facts, curve, curveEnd } = scoundrelSummary(
      dungeonWith(
        [{ type: 'room-avoided', cards: [] }],
        [
          {
            type: 'monster-slain',
            card: card('clubs', 10),
            fight: 'barehanded',
            damage: 10,
          },
        ],
        [{ type: 'potion-drunk', card: card('hearts', 5), healed: 5 }],
        [
          {
            type: 'monster-slain',
            card: card('spades', 14),
            fight: 'weapon',
            damage: 15,
          },
          { type: 'game-lost', score: -90 },
        ],
      ),
    )
    expect(factOf(facts, 'Monstros enfrentados')).toBe('2 de 26')
    // O sinal é o de menos da tela, e não o hífen.
    expect(factOf(facts, 'Pontos')).toMatch(/^−\d+$/)
    expect(factOf(facts, 'Dano sofrido')).toBe('25')
    expect(factOf(facts, 'Vida recuperada')).toBe('5')
    expect(factOf(facts, 'Salas evitadas')).toBe('1')
    expect(factOf(facts, 'Jogadas')).toBe('4')
    expect(curve).toEqual([1, 1, 0.5, 0.75, 0])
    expect(curveEnd).toBe('Dragão de 14 deu o último golpe.')
  })

  it('não põe a culpa num monstro quando a pessoa desistiu', () => {
    const { curveEnd } = scoundrelSummary(
      dungeonWith([{ type: 'game-abandoned', score: -188 }]),
    )
    expect(curveEnd).toBe('Desistiu com 20 de vida.')
  })
})

describe('a conta de uma partida de Regicide', () => {
  const [start] = [rulesFor(2).start(seededRandom(1)).events]
  const castleWith = (...plays: CastleEvent[][]): Journal<CastleEvent> => ({
    id: 'x',
    entries: [start ?? [], ...plays],
  })

  it('mostra os doze nobres e diz por que a partida acabou', () => {
    const { facts, foes, curve, curveEnd, curveTop } = regicideSummary(
      castleWith([{ type: 'game-lost', player: 0, reason: 'cannot-act' }]),
    )
    expect(foes).toHaveLength(12)
    expect(foes.some(({ fallen }) => fallen)).toBe(false)
    expect(factOf(facts, 'Nobres derrotados')).toBe('0 de 12')
    expect(factOf(facts, 'Jogadores')).toBe('2')
    expect(curve).toEqual([1, 1])
    expect(curveTop).toBe('14')
    expect(curveEnd).toBe('Acabaram as cartas para jogar.')
  })

  it('na vitória todos os nobres caíram', () => {
    const { foes } = regicideSummary(castleWith([{ type: 'game-won', medal: null }]))
    expect(foes.every(({ fallen }) => fallen)).toBe(true)
  })

  it('não conta quais nobres ainda vêm enquanto a partida dura', () => {
    expect(regicideSummary(castleWith()).foes).toEqual([])
  })
})
