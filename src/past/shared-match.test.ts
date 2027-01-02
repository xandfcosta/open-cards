import { describe, expect, it } from 'vitest'
import { seededRandom } from '../cards'
import { startMatch } from '../journal'
import type { PastMatch } from '../match-archive'
import { botCommand } from '../regicide/bot'
import { rulesFor } from '../regicide/engine'
import { NOBODY, seenFrom } from '../regicide/seat'
import { shortRegicide } from '../regicide/short-match'
import * as scoundrel from '../scoundrel/engine'
import { openPast } from './open-past'
import { packMatch, unpackMatch } from './shared-match'

const NAMES = ['Ana', 'Bia', 'Caio']

const castle = (
  players: readonly string[],
  plays = Number.POSITIVE_INFINITY,
): PastMatch => {
  const match = startMatch(rulesFor(Math.max(1, players.length)), 'r', seededRandom(4))
  for (let n = 0; n < plays && match.moment.state.status === 'playing'; n++) {
    const { state } = match.moment
    const player = state.current
    const command = botCommand(seenFrom(player, state, match.journal).state)
    // No solo, quem não tem jogada vira um Coringa, e o bot não conhece essa saída.
    if (!match.send({ player, command }).ok)
      match.send({ player, command: { type: 'flip-jester' } })
  }
  return { game: 'regicide', players, seat: 0, journal: match.journal, playedAt: 9 }
}

const dungeon = (): PastMatch => {
  const match = startMatch(scoundrel.rules, 's', seededRandom(3))
  while (match.moment.state.status === 'playing')
    match.send({
      type: 'take',
      cardId: scoundrel.cardsInRoom(match.moment.state)[0]?.id ?? '',
    })
  return {
    game: 'scoundrel',
    players: [],
    seat: 0,
    journal: match.journal,
    playedAt: 9,
  }
}

const sent = (match: PastMatch) => unpackMatch(packMatch(match))

describe('partida compartilhada', () => {
  it('chega com as mesmas jogadas e a mesma conta do fim', () => {
    for (const match of [dungeon(), castle([]), castle(NAMES)]) {
      const received = sent(match)
      if (!received) throw new Error('a partida não abriu')
      expect(received.journal.entries).toEqual(match.journal.entries)
      expect(openPast(received).summary).toEqual(openPast(match).summary)
    }
  })

  it('não leva o nome de ninguém, e nenhum texto fala com quem recebeu', () => {
    const received = sent(castle(NAMES))
    expect(received).toMatchObject({
      players: ['Jogador 1', 'Jogador 2', 'Jogador 3'],
      seat: NOBODY,
    })
    if (!received) return
    const { plays, hands } = openPast(received)
    expect(plays.some(({ text }) => /\bvocê\b/i.test(text))).toBe(false)
    expect(hands.map(({ name }) => name)).toEqual(['Jogador 1', 'Jogador 2', 'Jogador 3'])
  })

  it('só sai depois do fim, porque o diário revela o baralho', () => {
    expect(() => packMatch(castle(NAMES, 3))).toThrow('encerrada')
  })

  it('não abre uma partida sem fim, nem bytes quaisquer', () => {
    const { entries } = castle(NAMES, 3).journal
    expect(unpackMatch(shortRegicide.pack(entries as never))).toBeNull()
    expect(unpackMatch(new TextEncoder().encode('https://example.com'))).toBeNull()
    expect(unpackMatch(new Uint8Array())).toBeNull()
  })

  it('bytes trocados por alguém nunca derrubam a tela', () => {
    const random = seededRandom(5)
    for (const bytes of [packMatch(dungeon()), packMatch(castle(NAMES))])
      for (let times = 0; times < 300; times++) {
        const index = Math.floor(random() * bytes.length)
        const changed = bytes.with(index, Math.floor(random() * 256))
        expect(() => unpackMatch(changed)).not.toThrow()
      }
  })
})
