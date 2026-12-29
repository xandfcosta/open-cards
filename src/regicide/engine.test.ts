import { describe, expect, it } from 'vitest'
import { type Card, card, type Suit, seededRandom } from '../cards'
import {
  applyCommand,
  attackOf,
  buildCastle,
  buildTavern,
  type Command,
  canYield,
  type GameEvent,
  type GameState,
  handLimit,
  isValidPlay,
  jester,
  newGame,
  type PlayingCard,
  strengthOf,
  totalStrength,
} from './engine'

const C = (value: number) => card('clubs', value)
const S = (value: number) => card('spades', value)
const D = (value: number) => card('diamonds', value)
const H = (value: number) => card('hearts', value)
const [J, Q, K, A] = [11, 12, 13, 14]
const random = seededRandom(1)

interface Table extends Partial<Omit<GameState, 'enemy' | 'players'>> {
  hands: PlayingCard[][]
  enemy?: Card
  damage?: number
}

/** Mesa montada à mão. Sem indicação, o inimigo é o valete de ouros. */
const table = ({ hands, enemy = D(J), damage = 0, ...rest }: Table): GameState => ({
  status: 'playing',
  phase: 'play',
  players: hands.map((hand) => ({ hand, yieldedLastTurn: false })),
  current: 0,
  enemy: { card: enemy, damage, spades: 0, immunityCancelled: false },
  castle: [C(Q)],
  tavern: [],
  discard: [],
  table: [],
  soloJesters: 0,
  ...rest,
})

const play = (...cards: PlayingCard[]): Command => ({
  type: 'play',
  cardIds: cards.map((c) => c.id),
})
const discard = (...cards: PlayingCard[]): Command => ({
  type: 'discard',
  cardIds: cards.map((c) => c.id),
})
const yieldTurn: Command = { type: 'yield' }
const flip: Command = { type: 'flip-jester' }

/** Executa os comandos sempre pelo jogador da vez e devolve os eventos do último. */
const run = (state: GameState, ...commands: Command[]) => {
  let current = state
  let events: readonly GameEvent[] = []
  for (const command of commands) {
    const result = applyCommand(current, current.current, command, random)
    if (!result.ok) throw new Error(`comando recusado: ${result.reason}`)
    current = result.state
    events = result.events
  }
  return { state: current, events }
}

const rejection = (state: GameState, command: Command, player = state.current) => {
  const result = applyCommand(state, player, command, random)
  return result.ok ? null : result.reason
}

const handOf = (state: GameState, player: number) => state.players[player]?.hand

describe('preparação', () => {
  it.each([
    [1, 8, 40, 2],
    [2, 7, 40, 0],
    [3, 6, 41, 0],
    [4, 5, 42, 0],
  ])('%i jogador(es): mão de %i, taverna de %i', (count, hand, tavern, soloJesters) => {
    const state = newGame(count, seededRandom(3))
    expect(state.players.map((p) => p.hand.length)).toEqual(Array(count).fill(hand))
    expect(buildTavern(count)).toHaveLength(tavern)
    expect(state.tavern).toHaveLength(tavern - hand * count)
    expect(state.soloJesters).toBe(soloJesters)
  })

  it('recusa quantidade de jogadores fora de 1 a 4', () => {
    expect(() => newGame(0, random)).toThrow(RangeError)
    expect(() => newGame(5, random)).toThrow(RangeError)
  })

  it('o castelo traz valetes, depois damas, depois reis', () => {
    const values = buildCastle(random).map((c) => c.value)
    expect(values).toEqual([J, J, J, J, Q, Q, Q, Q, K, K, K, K])
  })

  it('figuras valem 10, 15 e 20; o Ás vale 1 e o Coringa, 0', () => {
    const cards = [C(J), C(Q), C(K), C(A), C(7), jester(1)]
    expect(cards.map(strengthOf)).toEqual([10, 15, 20, 1, 7, 0])
  })
})

describe('jogadas válidas', () => {
  it.each<[string, PlayingCard[]]>([
    ['uma carta', [C(9)]],
    ['Coringa sozinho', [jester(1)]],
    ['par de cincos', [C(5), D(5)]],
    ['trinca de três', [C(3), D(3), S(3)]],
    ['quadra de dois', [C(2), D(2), S(2), H(2)]],
    ['Ás com número', [C(A), D(8)]],
    ['Ás com figura', [C(A), D(K)]],
    ['dois Ases', [C(A), D(A)]],
  ])('aceita %s', (_name, cards) => expect(isValidPlay(cards)).toBe(true))

  it.each<[string, PlayingCard[]]>([
    ['nenhuma carta', []],
    ['par de seis', [C(6), D(6)]],
    ['trinca de quatro', [C(4), D(4), S(4)]],
    ['números diferentes', [C(2), D(3)]],
    ['par de valetes', [C(J), D(J)]],
    ['Ás com combo', [C(A), D(2), S(2)]],
    ['três Ases', [C(A), D(A), S(A)]],
    ['Coringa acompanhado', [jester(1), C(A)]],
  ])('recusa %s', (_name, cards) => expect(isValidPlay(cards)).toBe(false))
})

describe('poderes dos naipes', () => {
  it('paus causam dano dobrado', () => {
    const { state } = run(table({ hands: [[C(8), H(10)], []] }), play(C(8)))
    expect(state.enemy.damage).toBe(16)
  })

  it('espadas reduzem o ataque e se acumulam entre jogadores', () => {
    const start = table({
      hands: [
        [S(3), H(7)],
        [S(4), H(3)],
      ],
    })
    const first = run(start, play(S(3)))
    expect(attackOf(first.state.enemy)).toBe(7)
    const second = run(first.state, discard(H(7)), play(S(4)))
    expect(attackOf(second.state.enemy)).toBe(3)
  })

  it('com o ataque zerado, ninguém precisa descartar', () => {
    const { state } = run(table({ hands: [[S(10), C(2)], [C(3)]] }), play(S(10)))
    expect(state).toMatchObject({ phase: 'play', current: 1 })
  })

  it('copas devolvem cartas do descarte ao fundo da taverna', () => {
    const start = table({
      hands: [[H(2), C(10)], []],
      tavern: [S(9)],
      discard: [C(3), C(4), C(5)],
    })
    const { state, events } = run(start, play(H(2)))
    expect(state.tavern).toHaveLength(3)
    expect(state.tavern[0]).toEqual(S(9))
    expect(state.discard).toHaveLength(1)
    expect(events).toContainEqual({ type: 'tavern-healed', cards: state.tavern.slice(1) })
  })

  it('ouros distribuem uma carta por vez, pulando mãos cheias', () => {
    const full = [C(2), C(3), C(4), C(5), C(6), C(7)]
    const start = table({
      hands: [[D(4), S(9), S(8)], full, []],
      enemy: C(J),
      tavern: [H(2), H(3), H(4), H(5), H(6)],
    })
    const { state, events } = run(start, play(D(4)))
    expect(handOf(state, 0)).toEqual([S(9), S(8), H(2), H(4)])
    expect(handOf(state, 1)).toEqual(full)
    expect(handOf(state, 2)).toEqual([H(3), H(5)])
    expect(events).toContainEqual({
      type: 'cards-drawn',
      draws: [
        { player: 0, cards: [H(2), H(4)] },
        { player: 2, cards: [H(3), H(5)] },
      ],
    })
  })

  it('copas agem antes de ouros na mesma jogada', () => {
    const start = table({
      hands: [[H(2), D(2), S(10)]],
      enemy: C(J),
      discard: [C(3), C(4)],
    })
    const { state } = run(start, play(H(2), D(2)))
    expect(handOf(state, 0)).toHaveLength(3)
    expect(state.tavern).toEqual([])
  })

  it('exemplo do manual: 8 de ouros com Ás de paus compra 9 e causa 18', () => {
    const tavern = [2, 3, 4, 5, 6, 7, 8, 9, 10].map(S)
    const start = table({
      hands: [[D(8), C(A)], []],
      enemy: H(J),
      tavern,
    })
    const { state } = run(start, play(D(8), C(A)))
    expect(state.enemy.damage).toBe(18)
    expect(state.tavern).toEqual([])
  })

  it('exemplo do manual: trinca de 3 compra 9, bloqueia 9 e causa 18', () => {
    const start = table({
      hands: [[D(3), S(3), C(3)], []],
      enemy: H(J),
      tavern: [2, 3, 4, 5, 6, 7, 8, 9, 10].map(H),
    })
    const { state } = run(start, play(D(3), S(3), C(3)))
    expect(state.enemy.damage).toBe(18)
    expect(attackOf(state.enemy)).toBe(1)
    expect(state.tavern).toEqual([])
  })

  it('o Ás do mesmo naipe não repete o poder', () => {
    const { state } = run(table({ hands: [[C(4), C(A), H(10)], []] }), play(C(4), C(A)))
    expect(state.enemy.damage).toBe(10)
  })
})

describe('imunidade', () => {
  it.each<[Suit, (state: GameState) => unknown, unknown]>([
    ['clubs', (s) => s.enemy.damage, 5],
    ['spades', (s) => attackOf(s.enemy), 10],
    ['diamonds', (s) => s.tavern.length, 2],
    ['hearts', (s) => s.discard.length, 2],
  ])('o inimigo de %s anula o poder, mas não o dano', (suit, observe, expected) => {
    const start = table({
      hands: [[card(suit, 5), S(10)], []],
      enemy: card(suit, J),
      tavern: [H(9), H(8)],
      discard: [C(9), C(8)],
    })
    const { state } = run(start, play(card(suit, 5)))
    expect(state.enemy.damage).toBe(5)
    expect(observe(state)).toEqual(expected)
  })
})

describe('Coringa', () => {
  it('cancela a imunidade, pula o dano e deixa escolher o próximo', () => {
    const start = table({ hands: [[jester(1), C(2)], [C(3)], [C(4)]], enemy: C(J) })
    const played = run(start, play(jester(1))).state
    expect(played).toMatchObject({ phase: 'choose-next', current: 0 })
    expect(rejection(played, { type: 'choose-next', player: 3 })).toBe('no-such-player')
    const chosen = run(played, { type: 'choose-next', player: 2 }).state
    expect(chosen).toMatchObject({ phase: 'play', current: 2 })
    expect(run(chosen, play(C(4))).state.enemy.damage).toBe(8)
  })

  it('ativa espadas já jogadas, mas não dobra paus já jogados', () => {
    const hands = () => [
      [S(4), H(10)],
      [jester(1), C(2)],
    ]
    const spades = run(table({ hands: hands(), enemy: S(J) }), play(S(4)), discard(H(10)))
    expect(attackOf(spades.state.enemy)).toBe(10)
    expect(attackOf(run(spades.state, play(jester(1))).state.enemy)).toBe(6)

    const clubs = table({
      hands: [
        [C(4), H(10)],
        [jester(1), C(2)],
      ],
      enemy: C(J),
    })
    const after = run(clubs, play(C(4)), discard(H(10)), play(jester(1)))
    expect(after.state.enemy.damage).toBe(4)
  })
})

describe('derrotar um inimigo', () => {
  it('com dano exato, ele vai para o topo da taverna', () => {
    const start = table({ hands: [[H(5), C(2)], []], damage: 15, tavern: [S(9)] })
    const { state, events } = run(start, play(H(5)))
    expect(state.tavern).toEqual([D(J), S(9)])
    expect(state.discard).toEqual([H(5)])
    expect(events).toContainEqual({ type: 'enemy-defeated', card: D(J), exact: true })
  })

  it('com dano a mais, vai para o descarte com as cartas jogadas', () => {
    const start = table({ hands: [[H(6), C(2)], []], damage: 15, table: [S(7)] })
    const { state } = run(start, play(H(6)))
    expect(state.discard).toEqual([S(7), H(6), D(J)])
    expect(state.table).toEqual([])
  })

  it('quem derrota não sofre dano e enfrenta o próximo, que chega sem marcas', () => {
    const start = table({ hands: [[S(6), C(2)], [C(3)]], damage: 15 })
    const { state } = run(start, play(S(6)))
    expect(state).toMatchObject({ current: 0, phase: 'play', castle: [] })
    expect(state.enemy).toEqual({
      card: C(Q),
      damage: 0,
      spades: 0,
      immunityCancelled: false,
    })
  })

  it.each([
    ['copas curam a taverna', H(5), { healed: 2, drawn: 0, damage: 5 }],
    ['ouros compram cartas', D(5), { healed: 0, drawn: 3, damage: 5 }],
    ['paus dobram o dano', C(5), { healed: 0, drawn: 0, damage: 10 }],
  ])('a carta que derrota ainda ativa o poder: %s', (_case, blow, expected) => {
    const { events } = run(
      table({
        hands: [[blow, S(9)]],
        enemy: S(J),
        damage: 15,
        discard: [C(2), C(3)],
        tavern: [C(6), C(7), C(8)],
      }),
      play(blow),
    )
    expect(events.some((e) => e.type === 'enemy-defeated')).toBe(true)
    const [healed] = events.filter((e) => e.type === 'tavern-healed')
    const [drawn] = events.filter((e) => e.type === 'cards-drawn')
    const [damaged] = events.filter((e) => e.type === 'enemy-damaged')
    expect({
      healed: healed?.cards.length ?? 0,
      drawn: drawn?.draws.flatMap(({ cards }) => cards).length ?? 0,
      damage: damaged?.damage,
    }).toEqual(expected)
  })

  it('o escudo de espadas não passa para o próximo inimigo', () => {
    const { state } = run(table({ hands: [[S(5), H(9)]], damage: 15 }), play(S(5)))
    expect(attackOf(state.enemy)).toBe(15)
  })

  it('derrotar o último rei vence a partida', () => {
    const start = table({ hands: [[H(6)], []], enemy: C(K), damage: 35, castle: [] })
    const { state, events } = run(start, play(H(6)))
    expect(state.status).toBe('won')
    expect(events.at(-1)).toEqual({ type: 'game-won', medal: null })
    expect(rejection(state, yieldTurn)).toBe('game-over')
  })
})

describe('sofrer dano', () => {
  const suffering = () =>
    run(table({ hands: [[H(2), C(6), C(4), C(A)], [C(3)]] }), play(H(2))).state

  it('exige cobrir o ataque e passa a vez', () => {
    const state = suffering()
    expect(rejection(state, discard(C(6)))).toBe('damage-not-covered')
    const after = run(state, discard(C(6), C(4))).state
    expect(after).toMatchObject({ current: 1, phase: 'play' })
    expect(after.discard).toEqual([C(6), C(4)])
    expect(handOf(after, 0)).toEqual([C(A)])
  })

  it('perde na hora se a mão inteira não cobre', () => {
    const { state, events } = run(table({ hands: [[H(2), C(9)], [C(3)]] }), play(H(2)))
    expect(state.status).toBe('lost')
    expect(events.at(-1)).toEqual({
      type: 'game-lost',
      player: 0,
      reason: 'cannot-cover-damage',
    })
  })

  it('sem cartas, ainda pode passar; se nem isso puder, perde', () => {
    const withPartner = run(table({ hands: [[S(10)], []] }), play(S(10)))
    expect(withPartner.state).toMatchObject({ status: 'playing', current: 1 })
    const alone = run(table({ hands: [[S(10)]] }), play(S(10)))
    expect(alone.events.at(-1)).toMatchObject({ type: 'game-lost', reason: 'cannot-act' })
  })
})

describe('passar a vez', () => {
  it('vai direto ao dano, e o último não pode passar se todos passaram', () => {
    const hand = () => [H(10), C(2)]
    const start = table({ hands: [hand(), [S(10), C(3)], [D(10), C(4)]] })
    const afterTwo = run(
      start,
      yieldTurn,
      discard(H(10)),
      yieldTurn,
      discard(S(10)),
    ).state
    expect(afterTwo.enemy.damage).toBe(0)
    expect(canYield(afterTwo)).toBe(false)
    expect(rejection(afterTwo, yieldTurn)).toBe('cannot-yield')
    expect(canYield(run(afterTwo, play(C(4)), discard(D(10))).state)).toBe(true)
  })

  it('jogar uma carta apaga o passe anterior', () => {
    const start = table({
      hands: [
        [H(10), D(10), C(3), C(4)],
        [S(10), C(2), C(5)],
      ],
    })
    const passed = run(start, yieldTurn, discard(H(10))).state
    expect(canYield(passed)).toBe(false)
    const played = run(passed, play(C(2)), discard(S(10)), play(C(3)), discard(D(10)))
    expect(played.state.current).toBe(1)
    expect(canYield(played.state)).toBe(true)
  })

  it('no solo, nunca é permitido', () => {
    expect(rejection(table({ hands: [[C(2)]] }), yieldTurn)).toBe('cannot-yield')
  })
})

describe('Coringas do solo', () => {
  it('trocam a mão, sem contar como ouros nem cancelar a imunidade', () => {
    const start = table({
      hands: [[C(2), C(3)]],
      tavern: [2, 3, 4, 5, 6, 7, 8, 9, 10].map(S),
      soloJesters: 2,
    })
    const { state } = run(start, flip)
    expect(handOf(state, 0)).toEqual([2, 3, 4, 5, 6, 7, 8, 9].map(S))
    expect(state.discard).toEqual([C(2), C(3)])
    expect(state.soloJesters).toBe(1)
    expect(state.enemy.immunityCancelled).toBe(false)
  })

  it('salvam antes do dano; sem nenhum, a mão fraca perde', () => {
    const hands = [[H(2), C(3)]]
    const saved = run(table({ hands, tavern: [S(10)], soloJesters: 1 }), play(H(2))).state
    expect(saved).toMatchObject({ status: 'playing', phase: 'suffer' })
    expect(run(saved, flip).state).toMatchObject({ status: 'playing', soloJesters: 0 })

    const doomed = run(table({ hands, tavern: [S(9)], soloJesters: 1 }), play(H(2)))
    expect(run(doomed.state, flip).state.status).toBe('lost')
  })

  it.each([
    [2, 'gold'],
    [1, 'silver'],
    [0, 'bronze'],
  ])('vencer com %i sobrando dá medalha %s', (soloJesters, medal) => {
    const start = table({
      hands: [[H(6)]],
      enemy: C(K),
      damage: 35,
      castle: [],
      soloJesters,
    })
    expect(run(start, play(H(6))).events.at(-1)).toEqual({ type: 'game-won', medal })
  })

  it('não existem com mais jogadores', () => {
    expect(rejection(table({ hands: [[C(2)], [C(3)]] }), flip)).toBe('no-jester-left')
  })
})

describe('comandos inválidos', () => {
  const start = table({ hands: [[C(5), D(2)], [S(5)]] })

  it.each<[string, Command, number, string]>([
    ['fora da vez', play(S(5)), 1, 'not-your-turn'],
    ['carta de outra mão', play(S(5)), 0, 'card-not-in-hand'],
    ['carta repetida', play(C(5), C(5)), 0, 'card-not-in-hand'],
    ['combinação inválida', play(C(5), D(2)), 0, 'invalid-play'],
    ['descarte sem dano', discard(C(5)), 0, 'wrong-phase'],
    ['escolha sem Coringa', { type: 'choose-next', player: 1 }, 0, 'wrong-phase'],
  ])('recusa %s', (_name, command, player, reason) => {
    expect(rejection(start, command, player)).toBe(reason)
  })
})

describe('partidas aleatórias', () => {
  const allIds = (s: GameState): string[] =>
    [
      ...s.players.flatMap((p) => p.hand),
      ...s.tavern,
      ...s.discard,
      ...s.table,
      ...s.castle,
      s.enemy.card,
    ].map((c) => c.id)

  const pick = <T>(items: readonly T[], roll: () => number): T =>
    items[Math.floor(roll() * items.length)] as T

  const randomCommand = (state: GameState, roll: () => number): Command => {
    const hand = handOf(state, state.current) ?? []
    if (state.phase === 'choose-next') {
      return { type: 'choose-next', player: Math.floor(roll() * state.players.length) }
    }
    if (state.phase === 'suffer') {
      if (totalStrength(hand) < attackOf(state.enemy)) return flip
      const chosen: PlayingCard[] = []
      for (const c of [...hand].sort((a, b) => strengthOf(a) - strengthOf(b))) {
        if (totalStrength(chosen) < attackOf(state.enemy)) chosen.push(c)
      }
      return discard(...chosen)
    }
    if (hand.length === 0) return canYield(state) ? yieldTurn : flip
    if (canYield(state) && roll() < 0.1) return yieldTurn
    const first = pick(hand, roll)
    const partner = hand.find((c) => c !== first && isValidPlay([first, c]))
    return partner && roll() < 0.7 ? play(first, partner) : play(first)
  }

  it.each([1, 2, 3, 4])('com %i jogador(es), terminam sem perder cartas', (count) => {
    const cardCount = buildTavern(count).length + 12
    let defeated = 0
    for (let seed = 0; seed < 300; seed++) {
      const roll = seededRandom(seed)
      let state = newGame(count, roll)
      for (let step = 0; state.status === 'playing'; step++) {
        expect(step).toBeLessThan(2000)
        const command = randomCommand(state, roll)
        const result = applyCommand(state, state.current, command, roll)
        if (!result.ok) throw new Error(`${result.reason}: ${JSON.stringify(command)}`)
        state = result.state
        defeated += result.events.filter((e) => e.type === 'enemy-defeated').length
        const ids = allIds(state)
        expect(ids).toHaveLength(cardCount)
        expect(new Set(ids).size).toBe(cardCount)
        for (const p of state.players) {
          expect(p.hand.length).toBeLessThanOrEqual(handLimit(state))
        }
      }
    }
    expect(defeated).toBeGreaterThan(0)
  })
})

describe('desistência', () => {
  it('vale na vez de outro e em qualquer fase, e a partida é perdida', () => {
    for (const phase of ['play', 'suffer', 'choose-next'] as const) {
      const state = table({ hands: [[C(2)], [C(3)]], phase })
      const result = applyCommand(state, 1, { type: 'give-up' }, random)
      if (!result.ok) throw new Error(result.reason)
      expect(result.state.status).toBe('lost')
      expect(result.events).toEqual([{ type: 'game-abandoned', player: 1 }])
    }
  })
})
