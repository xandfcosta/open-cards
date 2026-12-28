import type { Card } from '../cards'
import { type Artwork, registerArtwork } from '../components/artwork'

/** Silhuetas contra a luz: a forma é escura, e a cor vem de `lightOf`. */
const spider: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <path class="line" d="M100 0V80" stroke-width="1.5" />
    <path class="line" d="M91 104 L74 70 L42 90" stroke-width="4.5" stroke-linecap="round" />
    <path class="line" d="M91 104 L66 88 L26 126" stroke-width="4.5" stroke-linecap="round" />
    <path class="line" d="M91 104 L66 110 L30 160" stroke-width="4.5" stroke-linecap="round" />
    <path class="line" d="M91 104 L76 124 L52 186" stroke-width="4.5" stroke-linecap="round" />
    <path class="line" d="M109 104 L126 70 L158 90" stroke-width="4.5" stroke-linecap="round" />
    <path class="line" d="M109 104 L134 88 L174 126" stroke-width="4.5" stroke-linecap="round" />
    <path class="line" d="M109 104 L134 110 L170 160" stroke-width="4.5" stroke-linecap="round" />
    <path class="line" d="M109 104 L124 124 L148 186" stroke-width="4.5" stroke-linecap="round" />
    <ellipse cx="100" cy="84" rx="21" ry="25" />
    <ellipse cx="100" cy="112" rx="12" ry="11" />
    <path class="line" d="M95 120l-3 11M105 120l3 11" stroke-width="3" stroke-linecap="round" />
    <path class="lit-line" d="M93 111l4 3M107 111l-4 3" stroke-width="2" />
  </svg>
`

const serpent: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <path d="M100 26c-11 0-18 7-20 17-26 7-42 24-41 44 1 24 32 34 43 62-26 4-56 10-56 27 0 15 34 24 74 24s74-9 74-24c0-17-30-23-56-27 11-28 42-38 43-62 1-20-15-37-41-44-2-10-9-17-20-17z" />
    <path class="lit" d="M86 46l10 5-8 2zM114 46l-10 5 8 2z" />
    <path class="lit-line" d="M100 60v10l-4 7M100 70l4 7" stroke-width="2.5" />
    <path class="lit-line" d="M46 174c20 9 88 9 108 0M84 92h32M86 106h28M89 120h22M92 134h16" stroke-width="2" opacity=".55" />
  </svg>
`

const reaper: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <path d="M154 22l5 2-22 176h-7z" />
    <path d="M160 26C130 2 84 8 62 40c28-15 62-14 94 0z" />
    <path d="M92 46c-22 6-33 28-31 54-22 16-34 50-37 100h132c-3-50-14-84-35-100 2-26-7-48-29-54z" />
    <path d="M92 64c-12 5-17 18-16 34 5 10 10 15 16 18 6-3 11-8 16-18 1-16-4-29-16-34z" fill="#241c22" />
    <path class="lit" d="M80 88l9 4-8 3zM104 88l-9 4 8 3z" />
    <path d="M118 122l22-8 3 9-22 11z" />
  </svg>
`

const demon: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <path d="M100 58c-10 0-17 5-20 12C62 66 48 50 47 20 32 48 40 78 70 90c1 10 4 17 8 23-34 6-56 26-64 87h172c-8-61-30-81-64-87 4-6 7-13 8-23 30-12 38-42 23-70-1 30-15 46-33 50-3-7-10-12-20-12z" />
    <path class="lit" d="M82 84l13 6-11 2zM118 84l-13 6 11 2z" />
  </svg>
`

const dragon: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <path d="M100 74C84 40 50 20 6 22c14 12 18 26 14 44 14-4 24 2 28 16 12-6 22-2 26 10zM100 74c16-34 50-54 94-52-14 12-18 26-14 44-14-4-24 2-28 16-12-6-22-2-26 10z" />
    <path d="M78 74L62 38l26 20 12-14 12 14 26-20-16 36c6 14 2 32-6 48l-4 22 34 20 10 36H54l10-36 34-20-14-22c-8-16-12-34-6-48z" />
    <path class="lit" d="M82 84l14 9-14 1zM118 84l-14 9 14 1z" />
    <path class="lit" d="M92 122l3 10 5-6 5 6 3-10z" />
    <path class="lit-line" d="M84 158h32M80 170h40M76 182h48" stroke-width="2" opacity=".5" />
  </svg>
`

const potion: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <path d="M91 28h18v8l-3 4v34l36 72c6 13-1 24-14 24H72c-13 0-20-11-14-24l36-72V40l-3-4z" />
    <path class="lit" d="M79 118h42l14 29c3 7 0 13-7 13H72c-7 0-10-6-7-13z" />
    <path d="M79 118h42l4 8c-16 7-32-5-50 0z" fill="#fff" opacity=".35" />
    <path d="M89 18h22v12H89z" />
  </svg>
`

const weapon: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <path d="M100 4l8 14v112H92V18z" />
    <path class="lit-line" d="M100 12v116" stroke-width="1.5" />
    <path d="M62 128c14 4 24 2 38 2s24 2 38-2l3 8c-14 5-26 4-41 4s-27 1-41-4z" />
    <path d="M95 140h10v36H95z" />
    <circle cx="100" cy="182" r="8" />
  </svg>
`

const back: Artwork = (html) => html`
  <svg class="crest" viewBox="0 0 50 70" aria-hidden="true">
    <path class="arch" d="M6 66V34C6 18 14 9 25 3c11 6 19 15 19 31v32z" />
    <path d="M25 26c-3 0-5 1.5-6 4-5-1-8-6-8-12-5 8-2 16 6 18 1 5 4 9 8 11 4-2 7-6 8-11 8-2 11-10 6-18 0 6-3 11-8 12-1-2.5-3-4-6-4z" />
  </svg>
`

export const BACK = 'scoundrel-back'

registerArtwork({
  spider,
  serpent,
  reaper,
  demon,
  dragon,
  potion,
  weapon,
  [BACK]: back,
})

type Drawable = Pick<Card, 'suit' | 'value'>

interface Figure {
  readonly art: string
  readonly name: string
}

/** O monstro muda com a força: dá para saber o perigo antes de ler o número. */
const MONSTERS: readonly (Figure & { readonly upTo: number })[] = [
  { upTo: 4, art: 'spider', name: 'Aranha' },
  { upTo: 7, art: 'serpent', name: 'Serpente' },
  { upTo: 10, art: 'reaper', name: 'Ceifador' },
  { upTo: 13, art: 'demon', name: 'Demônio' },
]
const STRONGEST: Figure = { art: 'dragon', name: 'Dragão' }

export const figureOf = ({ suit, value }: Drawable): Figure => {
  if (suit === 'hearts') return { art: 'potion', name: 'Poção' }
  if (suit === 'diamonds') return { art: 'weapon', name: 'Arma' }
  return MONSTERS.find(({ upTo }) => value <= upTo) ?? STRONGEST
}

/** Quanto mais forte o monstro, mais a luz puxa para o vermelho. */
export const lightOf = ({ suit, value }: Drawable): string => {
  if (suit === 'hearts') return '#e86a86'
  if (suit === 'diamonds') return '#9fc3c4'
  const danger = Math.round(((value - 2) / 12) * 100)
  return `color-mix(in oklab, #d6241f ${danger}%, #e08a2c)`
}

const SUIT_NAME = { clubs: 'paus', spades: 'espadas', hearts: 'copas', diamonds: 'ouros' }

export const nameOf = (card: Drawable): string =>
  `${figureOf(card).name} ${card.value} de ${SUIT_NAME[card.suit]}`
