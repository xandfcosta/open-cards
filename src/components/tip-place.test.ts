import { describe, expect, it } from 'vitest'
import { placeTip } from './tip-place'

const phone = { width: 390, height: 844 }
const tip = { width: 300, height: 120 }

describe('lugar da explicação', () => {
  it('fica em cima da carta quando cabe', () => {
    const card = { x: 100, y: 600, width: 100, height: 140 }
    expect(placeTip(card, tip, phone, [])).toEqual({ x: 8, y: 470 })
  })

  it('vai para baixo quando a carta está no topo da tela', () => {
    const card = { x: 100, y: 20, width: 190, height: 260 }
    expect(placeTip(card, tip, phone, []).y).toBe(290)
  })

  it('numa tela larga, prefere o lado a tapar um botão', () => {
    const card = { x: 500, y: 300, width: 200, height: 280 }
    const button = { x: 450, y: 200, width: 300, height: 60 }
    const place = placeTip(card, tip, { width: 1280, height: 800 }, [button])
    expect(place.x).toBe(710)
  })

  it('com um botão logo acima, sobe até passar dele', () => {
    const card = { x: 14, y: 400, width: 176, height: 240 }
    const buttons = [
      { x: 14, y: 340, width: 176, height: 44 },
      { x: 300, y: 660, width: 76, height: 110 },
      { x: 201, y: 590, width: 176, height: 44 },
      { x: 14, y: 660, width: 200, height: 40 },
    ]
    expect(placeTip(card, tip, phone, buttons).y).toBe(216)
  })

  it('nunca sai da tela', () => {
    const card = { x: 330, y: 300, width: 100, height: 140 }
    const { x, y } = placeTip(card, tip, phone, [])
    expect(x).toBeGreaterThanOrEqual(0)
    expect(x + tip.width).toBeLessThanOrEqual(phone.width)
    expect(y).toBeGreaterThanOrEqual(0)
  })
})
