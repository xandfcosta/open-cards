import { describe, expect, it } from 'vitest'
import { seededRandom } from '../cards'
import { type Match, startMatch } from '../journal'
import {
  type Command,
  type GameEvent,
  type GameState,
  type Move,
  rulesFor,
} from './engine'
import { NOBODY, seenFrom } from './seat'
import { toView } from './view'

type RegicideMatch = Match<GameState, Move, GameEvent>

const commandsFor = ({ players, current }: GameState): Command[] => {
  const cardIds = (players[current]?.hand ?? []).map((c) => c.id)
  return [
    ...cardIds.map((id) => ({ type: 'play', cardIds: [id] }) as const),
    { type: 'discard', cardIds },
    { type: 'yield' },
    ...players.map((_, player) => ({ type: 'choose-next', player }) as const),
    { type: 'flip-jester' },
  ]
}

/** Joga ao acaso e chama `visit` a cada jogada, inclusive na preparação. */
const playThrough = (
  playerCount: number,
  seed: number,
  visit: (match: RegicideMatch) => void,
) => {
  const match = startMatch(rulesFor(playerCount), 'partida', seededRandom(seed))
  const roll = seededRandom(seed + 1)
  visit(match)
  while (match.moment.state.status === 'playing') {
    const { state } = match.moment
    const commands = commandsFor(state)
    const start = Math.floor(roll() * commands.length)
    const sent = [...commands.slice(start), ...commands.slice(0, start)].some(
      (command) => match.send({ player: state.current, command }).ok,
    )
    if (!sent) throw new Error('nenhuma jogada foi aceita')
    visit(match)
  }
}

/** Cartas que já apareceram com a face para cima, somadas às que o jogador teve na mão. */
const knownTo = (seat: number, { journal }: RegicideMatch): Set<string> => {
  const known = new Set<string>()
  for (const event of journal.entries.flat()) {
    const seen = (() => {
      switch (event.type) {
        case 'game-started':
          return [...(event.hands[seat] ?? []), ...event.castle.slice(0, 1)]
        case 'cards-drawn':
          return event.draws.filter((d) => d.player === seat).flatMap((d) => d.cards)
        case 'cards-played':
        case 'damage-suffered':
          return event.cards
        case 'jester-flipped':
          return event.discarded
        case 'enemy-revealed':
          return [event.card]
        default:
          return []
      }
    })()
    for (const c of seen) known.add(c.id)
  }
  return known
}

const cardIdsIn = (value: unknown): string[] =>
  JSON.stringify(value).match(/(?:clubs|spades|diamonds|hearts|jester)-\d+/g) ?? []

describe('o que chega a cada jogador', () => {
  it.each([2, 3, 4])('com %i jogadores, nunca traz carta que ele não viu', (count) => {
    for (let seed = 0; seed < 40; seed++) {
      playThrough(count, seed, (match) => {
        for (let seat = NOBODY; seat < count; seat++) {
          const known = knownTo(seat, match)
          const received = seenFrom(seat, match.moment.state, match.journal)
          const leaked = cardIdsIn(received).filter((id) => !known.has(id))
          expect(leaked).toEqual([])
        }
      })
    }
  })

  it('não diz que a carta curada ou comprada por outro é uma já conhecida', () => {
    playThrough(3, 7, ({ moment, journal }) => {
      const { entries } = seenFrom(1, moment.state, journal)
      for (const event of entries.flat()) {
        if (event.type === 'tavern-healed') expect(event).not.toHaveProperty('cards')
        if (event.type !== 'cards-drawn') continue
        for (const draw of event.draws) {
          expect('cards' in draw).toBe(draw.player === 1)
        }
      }
    })
  })

  it('mostra a própria mão mesmo na vez de outro', () => {
    const { moment, journal } = startMatch(rulesFor(3), 'partida', seededRandom(1))
    const { state } = seenFrom(2, moment.state, journal)
    expect(state.hand).toEqual(moment.state.players[2]?.hand)
    expect(state.players.map((p) => p.cardCount)).toEqual([6, 6, 6])
  })
})

describe('a tela de cada jogador', () => {
  const match = startMatch(rulesFor(2), 'partida', seededRandom(1))
  const viewFrom = (seat: number, selected: readonly string[] = []) =>
    toView(seenFrom(seat, match.moment.state, match.journal), selected, {
      names: ['Ana', 'Bia'],
    })

  it('só deixa agir quem está na vez', () => {
    const cardOf = (seat: number) => viewFrom(seat).hand[0]?.id ?? ''
    expect(viewFrom(0, [cardOf(0)]).canConfirm).toBe(true)
    expect(viewFrom(1, [cardOf(1)])).toMatchObject({
      canConfirm: false,
      hint: 'Vez de Ana.',
    })
  })

  it('diz a quem só vê a mesa de quem é a vez, sem deixar agir', () => {
    expect(viewFrom(NOBODY)).toMatchObject({
      hint: 'Vez de Ana.',
      hand: [],
      canSelect: false,
      canConfirm: false,
      canYield: false,
    })
  })

  it('diz aos outros quanto falta cobrir', () => {
    const { state } = match.moment
    const attacked = { ...state, phase: 'suffer' as const }
    const seen = seenFrom(NOBODY, attacked, match.journal)
    expect(toView(seen, [], { names: ['Ana', 'Bia'] }).hint).toBe(
      'Ana precisa cobrir um ataque de 10.',
    )
  })

  it('conta que a mesa desistiu, quando quem a conduz não joga', () => {
    const left = startMatch(rulesFor(2), 'largada', seededRandom(1))
    left.send({ player: NOBODY, command: { type: 'give-up' } })
    for (const seat of [NOBODY, 0])
      expect(toView(seenFrom(seat, left.moment.state, left.journal), []).message).toBe(
        'A mesa desistiu da partida.',
      )
  })

  it('conta a mesma jogada do ponto de vista de cada um', () => {
    match.send({ player: 0, command: { type: 'yield' } })
    expect(viewFrom(0).message).toBe('Você passou a vez.')
    expect(viewFrom(1).message).toBe('Ana passou a vez.')
    expect(viewFrom(1).history).toEqual([{ step: 1, text: 'Ana passou a vez.' }])
  })
})
