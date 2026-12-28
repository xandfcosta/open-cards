import { rocket } from '../vendor/datastar-rocket.js'

/** O seletor de variação FE0E força o naipe como texto, em vez de emoji. */
const asText = (glyph: string): string => glyph + String.fromCodePoint(0xfe0e)

const GLYPHS = {
  clubs: asText('♣'),
  spades: asText('♠'),
  diamonds: asText('♦'),
  hearts: asText('♥'),
  jester: asText('★'),
}

rocket('playing-card', {
  mode: 'light',
  props: ({ oneOf, string, number }) => ({
    suit: oneOf('clubs', 'spades', 'diamonds', 'hearts', 'jester'),
    rank: string,
    value: number,
  }),
  render: ({ html, props: { suit, rank, value } }) => html`
    <span class="card-corner">${rank}<i>${GLYPHS[suit]}</i></span>
    <span class="card-value">${value}</span>
    <span class="card-suit">${GLYPHS[suit]}</span>
  `,
})
