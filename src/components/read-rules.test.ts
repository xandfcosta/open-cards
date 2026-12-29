import { describe, expect, it } from 'vitest'
import type { CardFace } from './card-mat'
import { readRules } from './read-rules'

const faceOf = (label: string): CardFace => ({
  suit: 'clubs',
  rank: label,
  art: '',
  back: '',
  light: '',
  name: '',
})
const read = (markdown: string, audience?: string) =>
  readRules(markdown, { numbers: { life: 20 }, faceOf, ...(audience && { audience }) })

describe('regras em Markdown', () => {
  it('lê títulos, parágrafos quebrados em linhas, números e exemplos', () => {
    const rules = `## Objetivo

Você começa com {life}
de vida.

Outro parágrafo.

- [5♦] **Arma: corte** Desconta
  o valor dela.
- [7♥] **Poção** Cura.
`
    expect(read(rules)).toEqual([
      {
        title: 'Objetivo',
        text: ['Você começa com 20 de vida.', 'Outro parágrafo.'],
        examples: [
          { face: faceOf('5♦'), title: 'Arma: corte', text: 'Desconta o valor dela.' },
          { face: faceOf('7♥'), title: 'Poção', text: 'Cura.' },
        ],
      },
    ])
  })

  it('mostra um trecho marcado só a quem ele serve', () => {
    const rules = `## Mão

Todos.

<!-- only friends both -->
Na mesa.
<!-- end -->
`
    expect(read(rules, 'both')[0]?.text).toEqual(['Todos.', 'Na mesa.'])
    expect(read(rules, 'solo')[0]?.text).toEqual(['Todos.'])
  })

  it.each([
    ['número que não existe', '## Vida\n\nSão {lives}.'],
    ['Markdown que a tela não desenha', '## Vida\n\nSão *vinte*.'],
    ['trecho marcado sem fim', '## Vida\n\n<!-- only solo -->\nVinte.'],
    ['parágrafo depois dos exemplos', '## Vida\n\n- [5♦] **Arma** Corta.\n\nVinte.'],
    ['texto antes do primeiro título', 'Vinte.'],
  ])('recusa %s', (_what, rules) => {
    expect(() => read(rules)).toThrow()
  })
})
