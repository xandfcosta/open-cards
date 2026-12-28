import { historyPanel } from '../history'
import type { TaggedLiteral } from '../vendor/datastar-rocket.js'

type Fragment = ReturnType<TaggedLiteral>

/** A mesa vista por um jogador. O que muda entre o solo e a sala vem de fora. */
export const board = (
  html: TaggedLiteral,
  { orders, ending }: { readonly orders: Fragment; readonly ending: Fragment },
) => html`
    <ol class="castle" aria-label="Inimigos do castelo">
      <template data-for="mark in $$view.castle">
        <li data-attr:data-progress="mark.progress" data-text="mark.rank"></li>
      </template>
    </ol>

    <section class="enemy" aria-label="Inimigo">
      <playing-card
        data-attr:suit="$$view.enemy.card.suit"
        data-attr:rank="$$view.enemy.card.rank"
        data-attr:value="$$view.enemy.card.value"
      ></playing-card>
      <div class="enemy-stats">
        <p>
          <strong data-text="$$view.enemy.healthLeft"></strong>
          de <span data-text="$$view.enemy.health"></span> de vida
        </p>
        <div class="life" aria-hidden="true">
          <span data-style:width="($$view.enemy.healthLeft / $$view.enemy.health) * 100 + '%'"></span>
        </div>
        <p><strong data-text="$$view.enemy.attack"></strong> de ataque</p>
        <p data-text="$$view.enemy.immunity"></p>
        <div class="played" aria-label="Cartas jogadas contra ele">
          <template data-for="card in $$view.table">
            <playing-card
              data-attr:suit="card.suit"
              data-attr:rank="card.rank"
              data-attr:value="card.value"
            ></playing-card>
          </template>
        </div>
      </div>
    </section>

    <p class="message" role="status" data-text="$$view.message"></p>

    <section class="hand" aria-label="Sua mão">
      <template data-for="card in $$view.hand">
        <button
          type="button"
          class="hand-card"
          data-attr:aria-label="card.name"
          data-attr:aria-pressed="card.selected ? 'true' : 'false'"
          data-attr:disabled="!$$view.canSelect"
          data-on:click="@toggle(card.id)"
        >
          <playing-card
            data-attr:suit="card.suit"
            data-attr:rank="card.rank"
            data-attr:value="card.value"
          ></playing-card>
        </button>
      </template>
    </section>

    <section class="orders" data-show="$$view.status === 'playing'">
      <p role="status" data-text="$$view.preview || $$view.hint"></p>
      <button
        type="button"
        class="primary"
        data-attr:disabled="!$$view.canConfirm"
        data-on:click="@confirm()"
        data-text="$$view.confirmLabel"
      ></button>
      ${orders}
    </section>

    <section class="ending" data-show="$$view.status !== 'playing'">
      <p data-text="$$view.ending"></p>
      ${ending}
    </section>

    <section class="piles">
      <p><strong data-text="$$view.tavernCount"></strong> na taverna</p>
      <p><strong data-text="$$view.discardCount"></strong> no descarte</p>
    </section>

    ${historyPanel(html)}
`
