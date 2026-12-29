import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { type CopyState, linkCopier } from './copy-link'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const setup = (writeText: (text: string) => Promise<void>) => {
  let state: CopyState = 'ready'
  const copy = linkCopier((next) => {
    state = next
  }, writeText)
  return { copy, state: () => state }
}

it('avisa que copiou e depois some', async () => {
  const written: string[] = []
  const { copy, state } = setup(async (text) => void written.push(text))
  await copy('https://jogo.test/#watch=sala')
  expect(written).toEqual(['https://jogo.test/#watch=sala'])
  expect(state()).toBe('copied')
  vi.runAllTimers()
  expect(state()).toBe('ready')
})

it('copiar de novo reinicia a contagem', async () => {
  const { copy, state } = setup(async () => {})
  await copy('a')
  vi.advanceTimersByTime(3000)
  await copy('a')
  vi.advanceTimersByTime(3000)
  expect(state()).toBe('copied')
})

it('uma falha fica na tela', async () => {
  let allowed = true
  const { copy, state } = setup(async () => {
    if (!allowed) throw new Error('sem permissão')
  })
  await copy('a')
  allowed = false
  await copy('a')
  vi.runAllTimers()
  expect(state()).toBe('failed')
})
