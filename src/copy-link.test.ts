import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { linkCopier } from './copy-link'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const setup = (writeText: (text: string) => Promise<void>) => {
  let notice = ''
  const copy = linkCopier((next) => {
    notice = next
  }, writeText)
  return { copy, notice: () => notice }
}

it('avisa que copiou e depois some', async () => {
  const written: string[] = []
  const { copy, notice } = setup(async (text) => void written.push(text))
  await copy('https://jogo.test/#watch=sala')
  expect(written).toEqual(['https://jogo.test/#watch=sala'])
  expect(notice()).toBe('Link copiado.')
  vi.runAllTimers()
  expect(notice()).toBe('')
})

it('copiar de novo reinicia a contagem', async () => {
  const { copy, notice } = setup(async () => {})
  await copy('a')
  vi.advanceTimersByTime(3000)
  await copy('a')
  vi.advanceTimersByTime(3000)
  expect(notice()).toBe('Link copiado.')
})

it('uma falha diz o que fazer e fica na tela', async () => {
  let allowed = true
  const { copy, notice } = setup(async () => {
    if (!allowed) throw new Error('sem permissão')
  })
  await copy('a')
  allowed = false
  await copy('a')
  vi.runAllTimers()
  expect(notice()).toContain('copie à mão')
})
