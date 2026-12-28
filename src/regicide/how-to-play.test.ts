import { describe, expect, it } from 'vitest'
import { howToPlay } from './how-to-play'

const textOf = (solo: boolean) => JSON.stringify(howToPlay(solo).sections)

describe('como jogar Regicide', () => {
  it('mostra a vida e o ataque de cada nobre', () => {
    const [goal] = howToPlay(true).sections
    expect(goal?.examples?.map(({ text }) => text)).toEqual([
      'Vida 20, ataque 10.',
      'Vida 30, ataque 15.',
      'Vida 40, ataque 20.',
    ])
  })

  it('sozinho, fala de trocar a mão, e não de passar a vez', () => {
    expect(textOf(true)).toContain('Trocar a mão')
    expect(textOf(true)).not.toContain('passar a vez')
  })

  it('entre amigos, fala da mão de cada um e de passar a vez', () => {
    expect(textOf(false)).toContain('7 cartas em 2 jogadores')
    expect(textOf(false)).toContain('passar a vez')
    expect(textOf(false)).not.toContain('Trocar a mão')
  })
})
