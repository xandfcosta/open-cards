import type { TaggedLiteral } from '../vendor/datastar-rocket.js'

/** O fim da partida, por cima da mesa. Lê `$$ended` e `$$view.ending` de quem o desenha. */
export const endingScreen = (html: TaggedLiteral, actions: unknown = '') => html`
  <section
    class="ending"
    aria-live="polite"
    data-attr:hidden="!$$ended"
    data-class:won="$$view.status === 'won'"
  >
    <h2 data-text="$$view.ending.title"></h2>
    <p data-text="$$view.ending.text"></p>
    ${actions}
  </section>
`
