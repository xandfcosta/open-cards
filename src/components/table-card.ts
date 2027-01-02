import './table-card.css'
import type { Suit } from '../cards'
import { rocket, type TaggedLiteral } from '../vendor/datastar-rocket.js'
import { type Artwork, drawArtwork } from './artwork'

export interface CardChoice {
  readonly id: string
  readonly label: string
  /** O número em destaque, como "−7". Pode ser vazio. */
  readonly value: string
  /** O que um leitor de tela diz do botão. */
  readonly name: string
}

export interface TableCardElement extends HTMLElement {
  /** Uma frase curta no pé da carta. */
  caption: string
  choices: readonly CardChoice[]
}

/** Escritos por inteiro: o navegador reclama de um `d` que ainda não recebeu o valor. */
const SUITS: Readonly<Record<Suit | 'jester', Artwork>> = {
  hearts: (html) =>
    html`<svg class="suit" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.5C5 15.5 2 11.8 2 8a5.3 5.3 0 0 1 10-2.4A5.3 5.3 0 0 1 22 8c0 3.8-3 7.5-10 13.5z" /></svg>`,
  diamonds: (html) =>
    html`<svg class="suit" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 20.5 12 12 22.5 3.5 12z" /></svg>`,
  spades: (html) =>
    html`<svg class="suit" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c5 5.5 9.5 8.5 9.5 12.7 0 2.8-2 4.7-4.5 4.7-1.5 0-2.9-.7-3.7-1.9.2 2 .9 3.7 2.2 5.5h-7c1.3-1.8 2-3.5 2.2-5.5-.8 1.2-2.2 1.9-3.7 1.9-2.5 0-4.5-1.9-4.5-4.7C2.5 10 7 7 12 1.5z" /></svg>`,
  clubs: (html) =>
    html`<svg class="suit" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8a4.7 4.7 0 1 1 0 9.4 4.7 4.7 0 0 1 0-9.4zM6.5 9.3a4.7 4.7 0 1 1 0 9.4 4.7 4.7 0 0 1 0-9.4zM17.5 9.3a4.7 4.7 0 1 1 0 9.4 4.7 4.7 0 0 1 0-9.4zM10 10h4c0 5 .7 9 2 12.5H8c1.3-3.5 2-7.5 2-12.5z" /></svg>`,
  jester: (html) =>
    html`<svg class="suit" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l3 7 7.500.6-5.700 4.900 1.800 7.300L12 17.300l-6.600 4 1.800-7.300L1.500 9.100l7.500-.6z" /></svg>`,
}

export const drawSuit: (html: TaggedLiteral, suit: string) => DocumentFragment = (
  html,
  suit,
) => SUITS[suit as keyof typeof SUITS](html)

const choiceButton = (
  html: TaggedLiteral,
  { id, label, value, name }: CardChoice,
) => html`
  <button type="button" data-choice="${id}" aria-label="${name}" data-on:click="@choose(el.dataset.choice)">${label} <b>${value}</b></button>
`

/**
 * Carta física, com frente e verso. Não sabe regra: mostra as escolhas que recebe e avisa qual foi
 * tocada pelo evento `choose`. O atributo `face-down` vira a carta, e `scarred` deixa a marca
 * de um golpe.
 */
rocket('table-card', {
  mode: 'light',
  props: ({ oneOf, string, array, object }) => ({
    suit: oneOf('clubs', 'spades', 'diamonds', 'hearts', 'jester'),
    rank: string,
    art: string,
    back: string,
    caption: string,
    choices: array(object({ id: string, label: string, value: string, name: string })),
  }),
  setup: ({ action, emit }) => {
    action('choose', (_context, id: string) => emit('choose', { id }))
  },
  render: ({ html, props: { suit, rank, art, back, caption, choices } }) => html`
    <div class="body"><div class="flip">
      <div class="front">
        <div class="figure">${drawArtwork(html, art)}</div>
        <div class="index"><b>${rank}</b>${SUITS[suit](html)}</div>
        <div class="choices">${choices.map((choice) => choiceButton(html, choice))}</div>
        <p class="caption">${caption}</p>
        <span class="scar"></span>
      </div>
      <div class="reverse">${drawArtwork(html, back)}</div>
    </div></div>
  `,
})
