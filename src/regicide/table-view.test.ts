import { describe, expect, it } from 'vitest'
import { seededRandom } from '../cards'
import { type GameState, newGame } from './engine'
import { seenFrom } from './seat'
import { cueOf } from './table-view'

const journal = { id: 'partida', entries: [] }

const cueFor = (seat: number, rest: Partial<GameState> = {}) =>
  cueOf(seenFrom(seat, { ...newGame(2, seededRandom(1)), ...rest }, journal).state)

describe('aviso da vez', () => {
  it('diz a quem está na vez o que se espera dele', () => {
    expect(cueFor(0)).toBe('Sua vez')
    expect(cueFor(0, { phase: 'suffer' })).toBe('Defenda-se')
    expect(cueFor(0, { phase: 'choose-next' })).toBe('Escolha quem joga')
  })

  it('fica vazio para os outros e depois do fim', () => {
    expect(cueFor(1)).toBe('')
    expect(cueFor(0, { status: 'lost' })).toBe('')
  })
})
