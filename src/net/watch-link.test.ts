import { expect, it } from 'vitest'
import { roomToWatch, watchLink } from './watch-link'

it('o link leva o espectador à mesma sala, sem expô-la na requisição', () => {
  const link = new URL(
    watchLink('https://jogo.test/scoundrel/?x=1#antigo', 'a1b2~9fX2kLm'),
  )
  expect(link.pathname + link.search).toBe('/scoundrel/?x=1')
  expect(roomToWatch(link.hash)).toBe('a1b2~9fX2kLm')
})

it('sem sala no endereço, não há o que assistir', () => {
  expect(roomToWatch('')).toBeNull()
  expect(roomToWatch('#assistir=')).toBeNull()
  expect(roomToWatch('#outra=coisa')).toBeNull()
})
