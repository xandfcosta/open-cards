import { describe, expect, it } from 'vitest'
import { type Random, seededRandom } from './cards'
import { startMatch } from './journal'
import * as regicide from './regicide/engine'
import { shortRegicide } from './regicide/short-match'
import * as scoundrel from './scoundrel/engine'
import { shortScoundrel } from './scoundrel/short-match'

const pick = <T>(items: readonly T[], random: Random): T =>
  items[Math.floor(random() * items.length)] as T

/** Insiste em comandos ao acaso até a partida acabar: passa por todo tipo de fato. */
const dungeonOf = (seed: number) => {
  const random = seededRandom(seed)
  const match = startMatch(scoundrel.rules, 'x', random)
  while (match.moment.state.status === 'playing') {
    const cards = scoundrel.cardsInRoom(match.moment.state)
    match.send(
      random() < 0.3
        ? { type: 'avoid' }
        : {
            type: 'take',
            cardId: pick(cards, random).id,
            fight: pick(['weapon', 'barehanded'], random),
          },
    )
  }
  return match.journal.entries
}

const castleOf = (players: number, seed: number) => {
  const random = seededRandom(seed)
  const match = startMatch(regicide.rulesFor(players), 'x', random)
  while (match.moment.state.status === 'playing') {
    const { current, players: seats } = match.moment.state
    const some = (seats[current]?.hand ?? []).filter(() => random() < 0.5)
    const cardIds = some.map(({ id }) => id)
    const command = pick<regicide.Command>(
      [
        { type: 'play', cardIds },
        { type: 'play', cardIds: cardIds.slice(0, 1) },
        { type: 'discard', cardIds },
        { type: 'yield' },
        { type: 'choose-next', player: Math.floor(random() * players) },
        ...(random() < 0.05 ? [{ type: 'flip-jester' } as const] : []),
      ],
      random,
    )
    match.send({ player: current, command })
  }
  return match.journal.entries
}

describe('partida em poucos bytes', () => {
  it('o Scoundrel volta com os mesmos fatos, e nunca passa de 300 bytes', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const entries = dungeonOf(seed)
      const bytes = shortScoundrel.pack(entries)
      expect(shortScoundrel.unpack(bytes)).toEqual(entries)
      expect(bytes.length).toBeLessThanOrEqual(300)
    }
  })

  it('o Regicide volta com os mesmos fatos, de 1 a 4 jogadores', () => {
    const seen = new Set<string>()
    for (const players of [1, 2, 3, 4])
      for (let seed = 1; seed <= 150; seed++) {
        const entries = castleOf(players, seed)
        for (const { type } of entries.flat()) seen.add(type)
        expect(shortRegicide.unpack(shortRegicide.pack(entries))).toEqual(entries)
      }
    // Só ganhar e desistir ficam de fora: ao acaso ninguém vence.
    expect(seen.size).toBeGreaterThanOrEqual(15)
  })

  it('guarda o fim de quem venceu ou desistiu', () => {
    const [start] = castleOf(1, 1)
    for (const end of [
      { type: 'game-won', medal: 'silver' },
      { type: 'game-won', medal: null },
      { type: 'game-abandoned', player: 0 },
    ] as const) {
      const entries = [start ?? [], [end]]
      expect(shortRegicide.unpack(shortRegicide.pack(entries))).toEqual(entries)
    }
  })

  it('não abre a partida de outro jogo, de outra versão ou cortada', () => {
    const bytes = shortScoundrel.pack(dungeonOf(1))
    expect(shortRegicide.unpack(bytes)).toBeNull()
    expect(shortScoundrel.unpack(bytes.with(0, (bytes[0] ?? 0) + 0b10000))).toBeNull()
    expect(shortScoundrel.unpack(bytes.slice(0, -2))).toBeNull()
    expect(shortScoundrel.unpack(new Uint8Array())).toBeNull()
  })

  it('bytes trocados nunca derrubam a leitura', () => {
    const random = seededRandom(7)
    const bytes = shortRegicide.pack(castleOf(3, 2))
    for (let times = 0; times < 2000; times++) {
      const index = 1 + Math.floor(random() * (bytes.length - 1))
      expect(() =>
        shortRegicide.unpack(bytes.with(index, Math.floor(random() * 256))),
      ).not.toThrow()
    }
  })

  it('recusa um fato que não cabe', () => {
    expect(() => shortScoundrel.pack([[{ type: 'game-won', score: 999 }]])).toThrow(
      RangeError,
    )
  })
})
