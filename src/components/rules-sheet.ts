import './rules-sheet.css'
import type { TaggedLiteral } from '../vendor/datastar-rocket.js'
import type { CardFace } from './card-mat'
import { menuIcon } from './menu-icon'

/** Uma carta do jogo ao lado do que ela faz. */
export interface RuleExample {
  readonly face: CardFace
  readonly title: string
  readonly text: string
}

export interface RuleSection {
  readonly title: string
  readonly text: readonly string[]
  readonly examples?: readonly RuleExample[]
}

export interface GameRules {
  readonly sections: readonly RuleSection[]
  readonly credit: string
  /** O manual de quem criou o jogo. */
  readonly manual: string
}

/** O botão que abre as regras de dentro de um jogo. */
export const rulesButton = (html: TaggedLiteral) => html`
  <button type="button" class="quiet" data-on:click="@openRules()">${menuIcon(html, 'rules')}<span>Como jogar</span></button>
`

const example = (html: TaggedLiteral, { face, title, text }: RuleExample) => html`
  <li>
    <table-card
      aria-hidden="true"
      suit="${face.suit}"
      rank="${face.rank}"
      art="${face.art}"
      style="${`--light: ${face.light}`}"
    ></table-card>
    <div><h4>${title}</h4><p>${text}</p></div>
  </li>
`

const section = (
  html: TaggedLiteral,
  { title, text, examples = [] }: RuleSection,
) => html`
  <section>
    <h3>${title}</h3>
    ${text.map((paragraph) => html`<p>${paragraph}</p>`)}
    <ul>${examples.map((item) => example(html, item))}</ul>
  </section>
`

/** O texto das regras, igual no menu e na página delas. */
export const rulesText = (
  html: TaggedLiteral,
  { sections, credit, manual }: GameRules,
) => html`
  ${sections.map((item) => section(html, item))}
  <footer>
    <p>${credit}</p>
    <a href="${manual}" target="_blank" rel="noreferrer">Regras oficiais, em inglês (PDF)</a>
  </footer>
`

/**
 * De dentro de um jogo as regras abrem por cima dele, e não na página delas: sair da tela encerraria
 * a conexão de quem joga entre amigos.
 */
export const rulesSheet = (html: TaggedLiteral, rules: GameRules) => html`
  <dialog class="rules" aria-label="Como jogar">
    <header>
      <h2>Como jogar</h2>
      <button type="button" class="primary" data-on:click="@closeRules()">Voltar</button>
    </header>
    ${rulesText(html, rules)}
  </dialog>
`
