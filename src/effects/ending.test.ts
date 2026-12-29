import { expect, it, vi } from 'vitest'
import { ENDING_MS, tellEnding } from './ending'
import { playSound } from './sound'
import { defeat, victory } from './table-sounds'
import type { Timeline } from './timeline'

vi.mock('./sound', () => ({ playSound: vi.fn() }))

it.each([
  { won: true, sound: victory },
  { won: false, sound: defeat },
])(
  'espera a última jogada ser vista antes de anunciar o fim (vitória: $won)',
  ({ won, sound }) => {
    const waits: { ms: number; run: () => void }[] = []
    const timeline = {
      after: (ms: number, run: () => void) => {
        waits.push({ ms, run })
        return () => {}
      },
    } as Timeline
    const onOver = vi.fn()

    tellEnding(timeline, won, onOver)
    expect(waits.map(({ ms }) => ms)).toEqual([ENDING_MS])
    expect(onOver).not.toHaveBeenCalled()

    waits[0]?.run()
    expect(playSound).toHaveBeenLastCalledWith(sound)
    expect(onOver).toHaveBeenCalledOnce()
  },
)
