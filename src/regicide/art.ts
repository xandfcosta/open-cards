import { type Artwork, registerArtwork } from '../components/artwork'
import type { CardFace } from '../components/card-mat'
import type { CardView } from './view'

/** Silhuetas contra a luz, como as da masmorra. A cor é a do naipe, e vem de `faceOf`. */
const jack: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <path class="line" d="M34 34V200" stroke-width="5" />
    <path d="M34 6l9 22-9 12-9-12zM36 44c18-6 26 4 28 22-9-8-18-8-28-3z" />
    <path d="M22 200c4-40 30-58 62-64l16 14 16-14c32 6 58 24 62 64z" />
    <path d="M100 60c-19 0-29 15-28 34 1 21 13 37 28 46 15-9 27-25 28-46 1-19-9-34-28-34z" />
    <path d="M71 78c-10 20-11 42-3 60l17-7c-8-14-10-30-8-46zM129 78c10 20 11 42 3 60l-17-7c8-14 10-30 8-46z" />
    <path d="M58 78c1-28 20-42 44-42 23 0 40 14 40 38-26-9-58-8-84 4z" />
    <path d="M126 46c8-26 28-38 54-38-6 22-22 42-46 50z" />
    <path class="lit" d="M81 94l14 5-12 3zM119 94l-14 5 12 3z" />
    <path class="lit-line" d="M70 162c18 12 42 12 60 0M62 180c24 12 52 12 76 0" stroke-width="2" opacity=".5" />
  </svg>
`

const queen: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <path d="M16 200c6-44 36-58 66-64l18 16 18-16c30 6 60 20 66 64z" />
    <path d="M56 156c-20-24-26-50-20-72 14 16 32 26 42 48zM144 156c20-24 26-50 20-72-14 16-32 26-42 48z" />
    <path d="M100 66c-17 0-26 14-25 32 1 19 12 34 25 43 13-9 24-24 25-43 1-18-8-32-25-32z" />
    <path d="M75 76c-13 22-14 46-1 66l13-8c-8-16-10-33-6-50zM125 76c13 22 14 46 1 66l-13-8c8-16 10-33 6-50z" />
    <path d="M67 74L56 26l23 24 21-38 21 38 23-24-11 48c-20-8-46-8-66 0z" />
    <path class="lit" d="M100 46l5 8-5 8-5-8zM76 58l4 6-4 5-3-5zM124 58l4 6-4 5-3-5z" />
    <path class="lit" d="M83 97l13 5-11 3zM117 97l-13 5 11 3z" />
    <path class="lit-line" d="M80 156c12 12 28 12 40 0" stroke-width="2.5" opacity=".7" />
    <path class="lit" d="M100 166l5 7-5 7-5-7z" />
  </svg>
`

const king: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <path class="line" d="M176 62V200" stroke-width="6" />
    <path d="M176 26l12 16-12 22-12-22z" />
    <path d="M6 200c4-48 38-64 74-70h40c36 6 70 22 74 70z" />
    <path d="M100 58c-22 0-33 14-32 36 0 34 12 62 32 80 20-18 32-46 32-80 1-22-10-36-32-36z" />
    <path d="M68 92c-12 18-10 42 4 58l10-10zM132 92c12 18 10 42-4 58l-10-10z" />
    <path d="M56 72V22l21 20 23-30 23 30 21-20v50c-26-9-62-9-88 0z" />
    <path class="lit" d="M66 58h68v5H66z" />
    <path class="lit" d="M79 86l17 7-14 3zM121 86l-17 7 14 3z" />
    <path class="lit-line" d="M88 122c4 14 6 26 12 40M112 122c-4 14-6 26-12 40M86 116c9-5 19-5 28 0" stroke-width="2" opacity=".6" />
  </svg>
`

const shield: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <path d="M100 16l64 20c5 70-13 118-64 150C49 154 31 106 36 36z" />
    <path class="lit-line" d="M100 34l48 15c3 54-10 90-48 116-38-26-51-62-48-116z" stroke-width="4" />
    <path class="lit" d="M94 58h12v28h26v12h-26v42H94V98H68V86h26z" />
  </svg>
`

const chalice: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <path d="M48 28h104c3 46-14 78-42 88v36c18 4 32 12 34 26H56c2-14 16-22 34-26v-36C62 106 45 74 48 28z" />
    <path class="lit" d="M59 42h82c-1 11-4 21-8 30H67c-4-9-7-19-8-30z" />
    <path class="lit-line" d="M76 90c7 8 15 12 24 13" stroke-width="4" stroke-linecap="round" />
  </svg>
`

const coins: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <circle cx="100" cy="62" r="42" /><circle cx="62" cy="132" r="42" /><circle cx="138" cy="132" r="42" />
    <circle class="lit-line" cx="100" cy="62" r="32" stroke-width="3" />
    <circle class="lit-line" cx="62" cy="132" r="32" stroke-width="3" />
    <circle class="lit-line" cx="138" cy="132" r="32" stroke-width="3" />
    <path class="lit" d="M100 44l12 18-12 18-12-18zM62 114l12 18-12 18-12-18zM138 114l12 18-12 18-12-18z" />
  </svg>
`

const mace: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <path d="M92 100h16v84c0 8-16 8-16 0z" />
    <path d="M100 6l13 24 26-8-8 26 25 14-25 14 8 26-26-8-13 24-13-24-26 8 8-26-25-14 25-14-8-26 26 8z" />
    <circle class="lit-line" cx="100" cy="62" r="19" stroke-width="4" />
    <path class="lit-line" d="M92 150h16M92 162h16" stroke-width="3" />
  </svg>
`

const wolf: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <path d="M40 14l36 38h48l36-38c10 40 8 76-10 102l-14 18-20 50h-32l-20-50-14-18C32 90 30 54 40 14z" />
    <path class="lit" d="M66 88l26 12-20 6zM134 88l-26 12 20 6z" />
    <path class="lit" d="M90 156h20l-10 12z" />
    <path class="lit-line" d="M52 40l14 24M148 40l-14 24" stroke-width="4" stroke-linecap="round" />
  </svg>
`

const jester: Artwork = (html) => html`
  <svg class="art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <path d="M100 84C90 34 52 12 20 36c20 6 28 22 30 44l4 36h92l4-36c2-22 10-38 30-44-32-24-70-2-80 48z" />
    <circle cx="20" cy="44" r="11" /><circle cx="180" cy="44" r="11" />
    <path d="M58 122h84c2 30-14 54-42 66-28-12-44-36-42-66z" />
    <path class="lit" d="M52 112h96v8H52zM72 138l22 6-20 6zM128 138l-22 6 20 6z" />
    <path class="lit-line" d="M80 162c12 12 28 12 40 0" stroke-width="4" stroke-linecap="round" />
  </svg>
`

const back: Artwork = (html) => html`
  <svg class="crest" viewBox="0 0 50 70" aria-hidden="true">
    <path d="M23.500 6h3v44L25 57l-1.500-7z" />
    <path d="M17 12h16v2.500H17zM25 1.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z" />
    <path d="M7 24l8 9 7-12v14h6V21l7 12 8-9-3 22H10z" />
    <path d="M10 48.500h11.500l1 3.500H10zM40 48.500H28.500l-1 3.500H40z" />
  </svg>
`

const BACK = 'regicide-back'

registerArtwork({
  'regicide-jack': jack,
  'regicide-queen': queen,
  'regicide-king': king,
  'regicide-wolf': wolf,
  'regicide-jester': jester,
  'regicide-shield': shield,
  'regicide-chalice': chalice,
  'regicide-coins': coins,
  'regicide-mace': mace,
  [BACK]: back,
})

/** Nas cartas de número, o desenho é o poder do naipe. */
const POWER: Readonly<Record<CardView['suit'], string>> = {
  spades: 'regicide-shield',
  hearts: 'regicide-chalice',
  diamonds: 'regicide-coins',
  clubs: 'regicide-mace',
  jester: 'regicide-jester',
}

const FIGURE: Readonly<Record<string, string>> = {
  J: 'regicide-jack',
  Q: 'regicide-queen',
  K: 'regicide-king',
  A: 'regicide-wolf',
}

export const LIGHT: Readonly<Record<CardView['suit'], string>> = {
  spades: '#8fb0d6',
  hearts: '#ee7d8f',
  diamonds: '#e9b949',
  clubs: '#8fbf7f',
  jester: '#c19ae0',
}

export { BACK }

export const faceOf = ({ suit, rank, name }: CardView): CardFace => ({
  suit,
  rank,
  art: FIGURE[rank] ?? POWER[suit],
  back: BACK,
  light: LIGHT[suit],
  name,
})
