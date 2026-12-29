import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listenPulse } from './pulse'

/** Uma sala com a Bia, em que se decide quando a aba dela responde. */
const room = () => {
  const answers: (() => void)[] = []
  const heard: string[] = []
  let users: Record<string, string[]> = { bia: ['aba-1'] }
  let awake = true
  const stop = listenPulse({
    users: () => users,
    ping: () =>
      new Promise<void>((resolve) => {
        if (awake) resolve()
        else answers.push(resolve)
      }),
    onSilent: (userId) => heard.push(`silêncio de ${userId}`),
    onBack: (userId) => heard.push(`volta de ${userId}`),
  })
  return {
    heard,
    stop,
    sleep: () => {
      awake = false
    },
    wake: () => {
      awake = true
      for (const answer of answers.splice(0)) answer()
    },
    leave: () => {
      users = {}
    },
  }
}

describe('pulso', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('não diz nada enquanto a pessoa responde', async () => {
    const { heard } = room()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(heard).toEqual([])
  })

  it('avisa uma vez do silêncio e uma da volta', async () => {
    const { heard, sleep, wake } = room()
    sleep()
    await vi.advanceTimersByTimeAsync(7_000)
    expect(heard).toEqual([])
    await vi.advanceTimersByTimeAsync(30_000)
    expect(heard).toEqual(['silêncio de bia'])
    wake()
    await vi.advanceTimersByTimeAsync(3_000)
    expect(heard).toEqual(['silêncio de bia', 'volta de bia'])
  })

  it('depois de parar, não avisa mais', async () => {
    const { heard, sleep, wake, stop } = room()
    sleep()
    await vi.advanceTimersByTimeAsync(4_000)
    stop()
    await vi.advanceTimersByTimeAsync(30_000)
    wake()
    await vi.advanceTimersByTimeAsync(3_000)
    expect(heard).toEqual([])
  })
})
