import { describe, expect, it } from 'vitest'
import { MARGIN, qrShape } from './qr-shape'

const link = (room: string) => `https://exemplo.dev/cartas/#join=${room}`

const darkAt = (path: string) =>
  [...path.matchAll(/M(\d+) (\d+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }))

describe('desenho do QR code', () => {
  it('deixa a margem clara dos quatro lados', () => {
    const { size, path } = qrShape(link('sala'))
    const places = darkAt(path).flatMap(({ x, y }) => [x, y])
    expect(Math.min(...places)).toBe(MARGIN)
    expect(Math.max(...places)).toBe(size - MARGIN - 1)
  })

  it('muda com o endereço', () => {
    expect(qrShape(link('uma')).path).not.toBe(qrShape(link('duas')).path)
  })

  it('o link de uma sala de verdade cabe em quadrados que a câmera distingue', () => {
    const room = `${'0'.repeat(36)}%7E${'a'.repeat(22)}`
    expect(
      qrShape(`https://exemplo.github.io/open-cards/#join=${room}`).size,
    ).toBeLessThan(55)
  })
})
