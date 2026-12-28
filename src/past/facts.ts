import './facts.css'
import type { TaggedLiteral } from '../vendor/datastar-rocket.js'

/** Os números de um jogo. Lê `$$facts` de quem o desenha. */
export const factSheet = (html: TaggedLiteral) => html`
  <dl class="facts">
    <template data-for="fact in $$facts">
      <div><dt data-text="fact.name"></dt><dd data-text="fact.value"></dd></div>
    </template>
  </dl>
`
