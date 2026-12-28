import { describe, expect, it } from 'vitest'
import { card, seededRandom } from '../cards'
import { type GameState, jester, newGame, type PlayingCard } from './engine'
import { previewAttack } from './preview'
import { seenFrom } from './seat'
import { toggleCard as toggle } from './selection'
import { toView } from './view'

const C = (value: number) => card('clubs', value)
const S = (value: number) => card('spades', value)
const D = (value: number) => card('diamonds', value)
const H = (value: number) => card('hearts', value)

/** A view lê do diário só o histórico, que aqui não importa. */
const journal = { id: 'partida', entries: [] }

const solo = (hand: PlayingCard[], rest: Partial<GameState> = {}): GameState => ({
  ...newGame(1, seededRandom(1)),
  players: [{ hand, yieldedLastTurn: false }],
  enemy: { card: D(11), damage: 0, spades: 0, immunityCancelled: false },
  castle: [H(12)],
  ...rest,
})

const viewOf = (state: GameState, selected: readonly string[]) =>
  toView(seenFrom(0, state, journal), selected, {
    forecast: previewAttack(state, selected),
  })

const previewOf = (state: GameState, ...cards: PlayingCard[]) =>
  viewOf(
    state,
    cards.map((c) => c.id),
  ).preview

describe('o inimigo', () => {
  it('mostra o ataque que resta e o que ele tinha sem o escudo', () => {
    const enemy = { card: D(11), damage: 4, spades: 6, immunityCancelled: false }
    expect(viewOf(solo([C(3)], { enemy }), []).enemy).toMatchObject({
      attack: 4,
      fullAttack: 10,
      healthLeft: 16,
      health: 20,
    })
  })
})

describe('escolher cartas', () => {
  const hand = [C(3), D(3), S(9), C(14)]
  const ids = (...cards: PlayingCard[]) => cards.map((c) => c.id)
  const toggleCard = (state: GameState, selected: readonly string[], cardId: string) =>
    toggle(seenFrom(0, state, journal).state, selected, cardId)

  it('junta o que combina e desmarca no segundo toque', () => {
    const state = solo(hand)
    const pair = toggleCard(state, ids(C(3)), D(3).id)
    expect(pair).toEqual(ids(C(3), D(3)))
    expect(toggleCard(state, pair, C(3).id)).toEqual(ids(D(3)))
  })

  it('ao atacar, uma carta que não combina começa outra escolha', () => {
    expect(toggleCard(solo(hand), ids(C(3), D(3)), S(9).id)).toEqual(ids(S(9)))
  })

  it('ao sofrer dano, qualquer carta se soma às outras', () => {
    const state = solo(hand, { phase: 'suffer' })
    expect(toggleCard(state, ids(C(3)), S(9).id)).toEqual(ids(C(3), S(9)))
  })
})

describe('prévia da jogada', () => {
  it('mostra o dano dobrado de paus', () => {
    expect(previewOf(solo([C(8), H(10)]), C(8))).toBe('16 de dano.')
  })

  it('mostra quanto o ataque cai com espadas', () => {
    expect(previewOf(solo([S(4), H(10)]), S(4))).toBe(
      '4 de dano, o ataque do inimigo cai para 6.',
    )
  })

  it('avisa quando a imunidade anula o poder', () => {
    expect(previewOf(solo([D(5), H(10)]), D(5))).toBe('5 de dano, sem o poder de ouros.')
  })

  it('anuncia a derrota exata sem revelar o próximo inimigo', () => {
    const enemy = { card: D(11), damage: 4, spades: 0, immunityCancelled: false }
    const preview = previewOf(solo([C(8), H(10)], { enemy }), C(8))
    expect(preview).toContain('derrota exata')
    expect(preview).not.toMatch(/dama|copas/)
  })
})

describe('tela', () => {
  it('fora da vez, mostra a mão mas não oferece jogadas', () => {
    const state = newGame(2, seededRandom(1))
    const view = toView(seenFrom(1, state, journal), [], { names: ['Ana', 'Bia'] })
    expect(view.hand).toHaveLength(7)
    expect(view).toMatchObject({ canSelect: false, canYield: false, hint: 'Vez de Ana.' })
  })

  it('só quem jogou o Coringa escolhe o próximo', () => {
    const state: GameState = { ...newGame(2, seededRandom(1)), phase: 'choose-next' }
    const choosing = (seat: number) =>
      toView(seenFrom(seat, state, journal), []).choosingNext
    expect([choosing(0), choosing(1)]).toEqual([true, false])
  })

  it('com vários jogadores, a vitória não tem medalha, mas é anunciada', () => {
    const state: GameState = { ...newGame(2, seededRandom(1)), status: 'won' }
    expect(toView(seenFrom(0, state, journal), []).ending).toEqual({
      title: 'Vitória',
      text: 'Os doze nobres caíram, e o castelo é de vocês.',
    })
  })

  it('ao sofrer dano, só confirma quando o ataque está coberto', () => {
    const state = solo([C(4), H(6)], { phase: 'suffer' })
    const partial = viewOf(state, [H(6).id])
    expect(partial).toMatchObject({ canConfirm: false, confirmLabel: 'Descartar' })
    expect(partial.preview).toBe('As cartas escolhidas somam 6 de 10.')
    expect(viewOf(state, [H(6).id, C(4).id]).canConfirm).toBe(true)
  })

  it('conta os inimigos: derrotados, atual e à espera', () => {
    const marks = (state: GameState) => viewOf(state, []).castle.map((m) => m.progress)
    const start = marks(newGame(1, seededRandom(1)))
    expect(start).toEqual(['current', ...Array(11).fill('waiting')])
    const won = solo([], { status: 'won', castle: [] })
    expect(marks(won)).toEqual(Array(12).fill('defeated'))
  })

  it('diz qual medalha a vitória rendeu', () => {
    const won = solo([], { status: 'won', castle: [], soloJesters: 1 })
    expect(viewOf(won, []).ending.text).toContain('prata')
  })

  it('a carta que outro jogou chega pronta para a tela, inclusive o Coringa', () => {
    const table = newGame(3, seededRandom(1))
    const played = { type: 'cards-played', player: 0, cards: [jester(1)] } as const
    const seen = seenFrom(1, table, { id: 'partida', entries: [[], [played]] })
    const { moves } = toView(seen, [])
    expect(moves[0]).toMatchObject({ cards: [{ suit: 'jester', name: 'Coringa' }] })
    expect(JSON.stringify(moves)).not.toContain('null')
  })

  it('sem ver o baralho, explica o poder dos naipes escolhidos', () => {
    const previewWith = (...hand: PlayingCard[]) =>
      toView(
        seenFrom(0, solo(hand), journal),
        hand.map(({ id }) => id),
      ).preview
    expect(previewWith(C(4), S(4))).toBe(
      'Ataque de 8. Paus dobram o dano. Espadas tiram 8 do ataque do inimigo.',
    )
    expect(previewWith(D(5))).toBe(
      'Ataque de 5. Ouros não têm poder contra este inimigo.',
    )
    expect(previewWith(jester(1))).toContain('acaba com a imunidade')
  })

  it('nunca usa null, que o Datastar leria como remover a chave', () => {
    const states = [solo([jester(1), C(2)]), solo([], { status: 'lost' })]
    for (const state of states) {
      expect(JSON.stringify(viewOf(state, []))).not.toContain('null')
    }
  })
})
