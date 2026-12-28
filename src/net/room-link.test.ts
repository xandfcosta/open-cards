import { expect, it } from 'vitest'
import { linkTo, roomIn } from './room-link'

it.each(['watch', 'join'] as const)(
  'o link %s leva à sala, sem expô-la na requisição',
  (kind) => {
    const link = new URL(
      linkTo('https://jogo.test/cartas/?x=1#antigo', kind, 'a1b2~9fX2kLm'),
    )
    expect(link.pathname + link.search).toBe('/cartas/?x=1')
    expect(roomIn(link.hash, kind)).toBe('a1b2~9fX2kLm')
  },
)

it('não confunde assistir com jogar', () => {
  expect(roomIn('#watch=sala', 'join')).toBeNull()
  expect(roomIn('#join=sala', 'watch')).toBeNull()
})

it('sem sala no endereço, não há aonde ir', () => {
  expect(roomIn('', 'watch')).toBeNull()
  expect(roomIn('#watch=', 'watch')).toBeNull()
  expect(roomIn('#regicide', 'join')).toBeNull()
})
