import { afterEach, describe, expect, it, vi } from 'vitest'
import * as regicide from './regicide/engine'
import { savedMatches } from './saved-match'
import * as scoundrel from './scoundrel/engine'

const KEY = 'jogo:match'

const memory = (content: Record<string, string> = {}) => {
  const items = new Map(Object.entries(content))
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  }
}

afterEach(() => vi.restoreAllMocks())

describe('partida guardada', () => {
  it('continua o Scoundrel de onde parou, até o fim', () => {
    const storage = memory()
    const open = () => savedMatches(KEY, scoundrel.rules, storage).open()
    let match = open()
    while (match.moment.state.status === 'playing') {
      const cardId = scoundrel.cardsInRoom(match.moment.state)[0]?.id ?? ''
      expect(match.send({ type: 'take', cardId })).toEqual({ ok: true })
      const reopened = open()
      expect(reopened.journal).toEqual(match.journal)
      expect(reopened.moment).toEqual(match.moment)
      match = reopened
    }
  })

  it('mantém as mãos e a vez no Regicide com vários jogadores', () => {
    const storage = memory()
    const open = () => savedMatches(KEY, regicide.rulesFor(3), storage).open()
    const match = open()
    match.send({ player: 0, command: { type: 'yield' } })
    expect(open().moment).toEqual(match.moment)
  })

  it('não guarda nada de um comando recusado', () => {
    const storage = memory()
    const matches = savedMatches(KEY, scoundrel.rules, storage)
    const match = matches.open()
    const before = storage.getItem(KEY)
    expect(match.send({ type: 'take', cardId: 'inexistente' }).ok).toBe(false)
    expect(storage.getItem(KEY)).toBe(before)
  })

  it('troca a partida guardada ao começar outra', () => {
    const matches = savedMatches(KEY, scoundrel.rules, memory())
    const first = matches.open()
    const second = matches.restart()
    expect(second.journal.id).not.toBe(first.journal.id)
    expect(matches.open().journal).toEqual(second.journal)
  })

  it('começar outra no meio é desistir da atual, se alguém jogou', () => {
    const kept = new Map<string, string | undefined>()
    const matches = savedMatches(KEY, scoundrel.rules, memory(), async (journal) => {
      kept.set(journal.id, journal.entries.at(-1)?.at(-1)?.type)
    })
    const untouched = matches.open()
    const played = matches.restart()
    expect(kept.get(untouched.journal.id)).toBe('room-dealt')
    const cardId = scoundrel.cardsInRoom(played.moment.state)[0]?.id ?? ''
    played.send({ type: 'take', cardId })
    const next = matches.restart()
    expect(kept.get(played.journal.id)).toBe('game-abandoned')
    expect(next.moment.state.status).toBe('playing')
  })

  it('consultar a partida guardada não começa nem grava nada', () => {
    const storage = memory()
    const matches = savedMatches(KEY, scoundrel.rules, storage)
    expect(matches.saved()).toBeNull()
    expect(storage.getItem(KEY)).toBeNull()
    const match = matches.open()
    expect(matches.saved()).toEqual(match.moment)
  })

  it('entrega o diário ao arquivo a cada jogada aceita, e a partida antiga quando pedem', async () => {
    const kept: number[] = []
    const matches = savedMatches(KEY, scoundrel.rules, memory(), async (journal) => {
      kept.push(journal.entries.length)
    })
    await matches.keep()
    expect(kept).toEqual([])
    const match = matches.open()
    match.send({ type: 'take', cardId: 'inexistente' })
    const cardId = scoundrel.cardsInRoom(match.moment.state)[0]?.id ?? ''
    match.send({ type: 'take', cardId })
    expect(kept).toEqual([1, 2])
    await matches.keep()
    expect(kept).toEqual([1, 2, 2])
  })

  it.each([
    ['texto quebrado', '{'],
    ['outro formato', JSON.stringify({ format: 0, journal: { id: 'x', entries: [] } })],
    ['sem diário', JSON.stringify({ format: 1 })],
    ['diário vazio', JSON.stringify({ format: 1, journal: { id: 'x', entries: [] } })],
  ])('começa outra se a guardada não serve: %s', (_case, content) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const match = savedMatches(KEY, scoundrel.rules, memory({ [KEY]: content })).open()
    expect(match.moment.state.status).toBe('playing')
    expect(match.journal.entries).toHaveLength(1)
  })

  it('segue jogando quando o navegador não deixa guardar', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error('sem espaço')
      },
    }
    const match = savedMatches(KEY, scoundrel.rules, full).open()
    const cardId = scoundrel.cardsInRoom(match.moment.state)[0]?.id ?? ''
    expect(match.send({ type: 'take', cardId }).ok).toBe(true)
    expect(logged).toHaveBeenCalled()
  })
})
