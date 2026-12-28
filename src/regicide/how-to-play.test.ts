import { describe, expect, it } from 'vitest'
import { howToPlay } from './how-to-play'

const textOf = (audience: Parameters<typeof howToPlay>[0]) =>
  JSON.stringify(howToPlay(audience).sections)

describe('como jogar Regicide', () => {
  it('mostra a vida e o ataque de cada nobre', () => {
    const [goal] = howToPlay('solo').sections
    expect(goal?.examples?.map(({ text }) => text)).toEqual([
      'Vida 20, ataque 10.',
      'Vida 30, ataque 15.',
      'Vida 40, ataque 20.',
    ])
  })

  it('sozinho, fala de trocar a mão, e não de passar a vez', () => {
    expect(textOf('solo')).toContain('Coringas fora do baralho')
    expect(textOf('solo')).not.toContain('passar a vez')
  })

  it('entre amigos, fala da mão de cada um e de passar a vez', () => {
    expect(textOf('friends')).toContain('7 cartas em 2 jogadores')
    expect(textOf('friends')).toContain('passar a vez')
    expect(textOf('friends')).not.toContain('Coringas fora do baralho')
  })

  it('para quem ainda vai escolher, explica os dois modos', () => {
    expect(textOf('both')).toContain('Coringas fora do baralho')
    expect(textOf('both')).toContain('passar a vez')
  })
})
