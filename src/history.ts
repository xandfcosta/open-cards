import type { TaggedLiteral } from './vendor/datastar-rocket.js'

export interface HistoryLine {
  readonly step: number
  readonly text: string
}

/** O que aconteceu em cada jogada, da mais recente à primeira. A preparação fica de fora. */
export const historyOf = <Event>(
  entries: readonly (readonly Event[])[],
  describe: (events: readonly Event[]) => string,
): HistoryLine[] =>
  entries
    .map((events, step) => ({ step, text: describe(events) }))
    .slice(1)
    .reverse()

/** Lê `$$view.history` do componente que o desenha. */
export const historyPanel = (html: TaggedLiteral) => html`
  <details class="history">
    <summary>Histórico da partida (<span data-text="$$view.history.length"></span>)</summary>
    <ul>
      <template data-for="line in $$view.history">
        <li><b data-text="line.step"></b><span data-text="line.text"></span></li>
      </template>
    </ul>
  </details>
`
