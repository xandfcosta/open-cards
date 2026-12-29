import { describe, expect, it } from 'vitest'
import { type Card, card, seededRandom } from '../cards'
import {
  applyCommand,
  buildDeck,
  type Command,
  canAvoid,
  canUseWeapon,
  cardsInRoom,
  type FightMode,
  type GameEvent,
  type GameState,
  kindOf,
  MAX_HEALTH,
  newGame,
  scoreOf,
  startGame,
} from './engine'

const C = (value: number) => card('clubs', value)
const S = (value: number) => card('spades', value)
const D = (value: number) => card('diamonds', value)
const H = (value: number) => card('hearts', value)

const run = (state: GameState, ...commands: Command[]) => {
  let current = state
  let events: readonly GameEvent[] = []
  for (const command of commands) {
    const result = applyCommand(current, command)
    if (!result.ok) throw new Error(`comando recusado: ${result.reason}`)
    current = result.state
    events = result.events
  }
  return { state: current, events }
}

const take = (c: Card, fight?: FightMode): Command => ({
  type: 'take',
  cardId: c.id,
  ...(fight ? { fight } : {}),
})
const avoid: Command = { type: 'avoid' }

const allCards = (s: GameState): string[] =>
  [
    ...s.dungeon,
    ...cardsInRoom(s),
    ...s.discard,
    ...(s.weapon ? [s.weapon.card, ...s.weapon.slain] : []),
  ].map((c) => c.id)

describe('baralho', () => {
  it('tem 26 monstros, 9 armas e 9 poções, sem repetição', () => {
    const deck = buildDeck()
    const count = (kind: string) => deck.filter((c) => kindOf(c) === kind).length
    expect([count('monster'), count('weapon'), count('potion')]).toEqual([26, 9, 9])
    expect(new Set(deck.map((c) => c.id)).size).toBe(44)
  })

  it('repete a partida com a mesma semente', () => {
    expect(newGame(seededRandom(7))).toEqual(newGame(seededRandom(7)))
    expect(newGame(seededRandom(7))).not.toEqual(newGame(seededRandom(8)))
  })
})

describe('sala', () => {
  const deck = [C(2), C(3), C(4), C(5), S(6), S(7), S(8), S(9), S(10)]

  it('mantém a carta que sobrou no lugar e compra três', () => {
    const { state, events } = run(startGame(deck), take(C(2)), take(C(3)), take(C(5)))
    expect(state.room).toEqual([S(6), S(7), C(4), S(8)])
    expect(events.at(-1)).toEqual({ type: 'room-dealt', cards: [S(6), S(7), S(8)] })
  })

  it('ao evitar, manda as quatro cartas para o fundo', () => {
    const { state } = run(startGame(deck), avoid)
    expect(state.room).toEqual([S(6), S(7), S(8), S(9)])
    expect(state.dungeon).toEqual([S(10), C(2), C(3), C(4), C(5)])
  })

  it('não deixa evitar duas salas seguidas, mas libera depois de enfrentar uma', () => {
    const avoided = run(startGame(deck), avoid).state
    expect(applyCommand(avoided, avoid)).toEqual({ ok: false, reason: 'cannot-avoid' })
    const healthy = { ...avoided, health: 1000 }
    const faced = run(healthy, take(S(6)), take(S(7)), take(S(8))).state
    expect(canAvoid(faced)).toBe(true)
  })

  it('não deixa evitar depois de enfrentar uma carta', () => {
    expect(canAvoid(run(startGame(deck), take(C(2))).state)).toBe(false)
  })

  it('recusa carta que não está na sala', () => {
    expect(applyCommand(startGame(deck), take(S(10)))).toEqual({
      ok: false,
      reason: 'card-not-in-room',
    })
  })
})

describe('poções', () => {
  it('cura até o limite de 20', () => {
    const start = startGame([C(5), H(9), C(2), C(3)])
    const { state, events } = run(start, take(C(5)), take(H(9)))
    expect(state.health).toBe(20)
    expect(events[0]).toMatchObject({ type: 'potion-drunk', healed: 5 })
  })

  it('desperdiça a segunda do turno e volta a curar no turno seguinte', () => {
    const start = startGame([C(14), H(2), H(3), C(2), H(4), C(3), C(4)])
    const second = run(start, take(C(14)), take(H(2)), take(H(3)))
    expect(second.state.health).toBe(8)
    expect(second.events[0]).toMatchObject({ type: 'potion-wasted' })
    expect(run(second.state, take(H(4))).state.health).toBe(12)
  })
})

describe('combate', () => {
  it('sem arma, o dano é o valor cheio', () => {
    const { state } = run(startGame([C(11), C(2), C(3), C(4)]), take(C(11)))
    expect(state.health).toBe(9)
    expect(state.discard).toEqual([C(11)])
  })

  it('com arma, o dano é a diferença e nunca cura', () => {
    const start = startGame([D(5), C(11), C(3), C(4)])
    const { state } = run(start, take(D(5)), take(C(11), 'weapon'), take(C(3), 'weapon'))
    expect(state.health).toBe(14)
    expect(state.weapon?.slain).toEqual([C(11), C(3)])
  })

  it('a arma usada só serve para monstros mais fracos que o último', () => {
    const start = startGame([D(5), S(6), C(6), C(12)])
    const { state } = run(start, take(D(5)), take(S(6), 'weapon'))
    expect(canUseWeapon(state, C(5))).toBe(true)
    expect(canUseWeapon(state, C(6))).toBe(false)
    expect(applyCommand(state, take(C(12), 'weapon'))).toEqual({
      ok: false,
      reason: 'weapon-unusable',
    })
    expect(run(state, take(C(12), 'barehanded')).state.weapon).toEqual(state.weapon)
  })

  it('trocar de arma descarta a antiga com os monstros dela', () => {
    const start = startGame([D(5), C(3), D(2), C(4)])
    const { state } = run(start, take(D(5)), take(C(3), 'weapon'), take(D(2)))
    expect(state.weapon).toEqual({ card: D(2), slain: [] })
    expect(state.discard).toEqual([D(5), C(3)])
  })
})

describe('fim de jogo', () => {
  it('na derrota, subtrai só os monstros que restam no baralho', () => {
    const start = startGame([C(14), S(14), C(2), C(3), C(10), D(9), S(4)])
    const { state, events } = run(start, take(C(14)), take(S(14)))
    expect(state).toMatchObject({ status: 'lost', health: 0 })
    expect(events.at(-1)).toEqual({ type: 'game-lost', score: -14 })
    expect(applyCommand(state, take(C(2)))).toEqual({ ok: false, reason: 'game-over' })
  })

  it('na vitória, a pontuação é a vida', () => {
    const { state } = run(startGame([C(2), C(3)]), take(C(2)), take(C(3)))
    expect(state.status).toBe('won')
    expect(scoreOf(state)).toBe(15)
  })

  it('soma a poção quando ela é a última carta e a vida está cheia', () => {
    const { state } = run(startGame([H(3), H(7)]), take(H(3)), take(H(7)))
    expect(scoreOf(state)).toBe(27)
  })
})

it('partidas aleatórias sempre terminam e nunca perdem cartas', () => {
  const outcomes = new Set<string>()
  for (let seed = 0; seed < 500; seed++) {
    const random = seededRandom(seed)
    // Metade das partidas recupera a vida a cada passo, para chegar ao fim do baralho.
    const immortal = seed % 2 === 1
    let state = newGame(random)
    for (let step = 0; state.status === 'playing'; step++) {
      expect(step).toBeLessThan(100)
      if (immortal) state = { ...state, health: MAX_HEALTH }
      const cards = cardsInRoom(state)
      const picked = cards[Math.floor(random() * cards.length)] as Card
      const fight = canUseWeapon(state, picked) ? 'weapon' : 'barehanded'
      state = run(
        state,
        canAvoid(state) && random() < 0.3 ? avoid : take(picked, fight),
      ).state
      expect(new Set(allCards(state)).size).toBe(44)
      expect(allCards(state)).toHaveLength(44)
    }
    outcomes.add(state.status)
  }
  expect(outcomes).toEqual(new Set(['won', 'lost']))
})

describe('desistência', () => {
  it('encerra a partida como derrota, com os pontos de quem perde ali', () => {
    const { state, events } = run(newGame(seededRandom(3)), { type: 'give-up' })
    expect(state.status).toBe('lost')
    expect(events).toEqual([{ type: 'game-abandoned', score: scoreOf(state) }])
    expect(applyCommand(state, { type: 'give-up' })).toEqual({
      ok: false,
      reason: 'game-over',
    })
  })
})
