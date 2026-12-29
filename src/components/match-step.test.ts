import { describe, expect, it } from 'vitest'
import { stepTo } from './match-step'

describe('como a mesa chega à nova view', () => {
  const before = { match: 'a', step: 4 }

  it('monta do zero quando ainda não há nada na mesa', () => {
    expect(stepTo(null, before)).toBe('fresh')
  })

  it('fica como está quando a jogada é a mesma', () => {
    expect(stepTo(before, { match: 'a', step: 4 })).toBe('same')
  })

  it('conta a jogada logo depois', () => {
    expect(stepTo(before, { match: 'a', step: 5 })).toBe('next')
  })

  it('monta do zero quando perdeu jogadas ou voltou atrás', () => {
    expect(stepTo(before, { match: 'a', step: 6 })).toBe('fresh')
    expect(stepTo(before, { match: 'a', step: 3 })).toBe('fresh')
  })

  it('monta do zero em outra partida, mesmo que o número da jogada seja o seguinte', () => {
    expect(stepTo(before, { match: 'b', step: 5 })).toBe('fresh')
    expect(stepTo(before, { match: 'b', step: 4 })).toBe('fresh')
  })
})
