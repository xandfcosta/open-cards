import type { TaggedLiteral } from '../vendor/datastar-rocket.js'

/**
 * Uma cena por jogo, em silhueta contra a luz. As cores vêm de `hub.css`.
 * Quando a tela corta a altura, cada cena guarda a figura: a cabeça em cima, a coroa no meio.
 */
export const scoundrelCover = (html: TaggedLiteral) => html`
  <svg class="cover" data-cover="scoundrel" viewBox="0 0 400 600" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    <path class="glow" d="M60 600V270C60 150 130 70 200 24c70 46 140 126 140 246v330z" />
    <path d="M200 130c-22 0-38 11-44 28-34-6-60-38-60-88-36 58-18 118 46 136 3 18 9 32 18 42-48 10-88 44-100 122v230h280V370c-12-78-52-112-100-122 9-10 15-24 18-42 64-18 82-78 46-136 0 50-26 82-60 88-6-17-22-28-44-28z" />
    <path class="glow eyes" d="M160 188l30 12-25 6zM240 188l-30 12 25 6z" />
  </svg>
`

export const regicideCover = (html: TaggedLiteral) => html`
  <svg class="cover" data-cover="regicide" viewBox="0 0 400 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <circle class="glow" cx="200" cy="300" r="138" />
    <path d="M92 236l44 62 64-96 64 96 44-62-18 150H110z" />
    <g class="sword">
      <path class="blade" d="M190 60h20v390l-10 34-10-34z" />
      <path class="blade-shade" d="M200 60h10v390l-10 34z" />
      <path d="M130 62c26 8 46 4 70 4s44 4 70-4l5 13c-26 10-50 8-75 8s-49 2-75-8zM192 14h16v52h-16z" />
      <circle cx="200" cy="10" r="13" />
    </g>
    <path d="M106 398h188v22H106z" />
    <path class="glow" d="M138 405.500h12v7h-12zM194 405.500h12v7h-12zM250 405.500h12v7h-12z" />
  </svg>
`
