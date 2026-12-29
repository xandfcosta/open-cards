import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { coverAbsences } from './absences'

const mesa = () => {
  const table = {
    seats: [
      { userId: 'ana', name: 'Ana' },
      { userId: 'bia', name: 'Bia' },
    ],
    started: true,
    online: new Set(['ana']),
    bots: new Set<string>(),
    botTurn: false,
    handOver: vi.fn((userId: string) => void table.bots.add(userId)),
    playBot: vi.fn(),
  }
  return table
}

describe('ausências', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('só dá alguém como ausente depois de um tempo', () => {
    const table = mesa()
    const absences = coverAbsences(table)
    absences.follow()
    vi.advanceTimersByTime(10_000)
    // Outra mudança na mesa não recomeça a contagem.
    absences.follow()
    expect(table.handOver).not.toHaveBeenCalled()
    vi.advanceTimersByTime(5_000)
    expect(table.handOver).toHaveBeenCalledExactlyOnceWith('bia')
  })

  it('quem volta a tempo continua jogando', () => {
    const table = mesa()
    const absences = coverAbsences(table)
    absences.follow()
    table.online.add('bia')
    absences.follow()
    vi.advanceTimersByTime(60_000)
    expect(table.handOver).not.toHaveBeenCalled()
  })

  it('o bot faz uma jogada por vez, com uma pausa', () => {
    const table = mesa()
    table.botTurn = true
    const absences = coverAbsences(table)
    absences.follow()
    absences.follow()
    expect(table.playBot).not.toHaveBeenCalled()
    vi.advanceTimersByTime(3_000)
    expect(table.playBot).toHaveBeenCalledOnce()
  })

  it('para tudo quando a mesa fecha', () => {
    const table = mesa()
    table.botTurn = true
    const absences = coverAbsences(table)
    absences.follow()
    absences.stop()
    vi.advanceTimersByTime(60_000)
    expect(table.handOver).not.toHaveBeenCalled()
    expect(table.playBot).not.toHaveBeenCalled()
  })
})
