import { historyPanel } from '../history'
import type { TaggedLiteral } from '../vendor/datastar-rocket.js'
import { MAX_HEALTH } from './engine'

const choices = (html: TaggedLiteral) => html`
  <div class="choices">
    <template data-for="choice in slot.choices">
      <button
        type="button"
        data-attr:data-fight="choice.fight"
        data-on:click="@take(slot.card.id, choice.fight)"
      >
        <span data-text="choice.label"></span>
        <small data-text="choice.effect"></small>
      </button>
    </template>
  </div>
`

const avoidButton = (html: TaggedLiteral) => html`
  <button
    type="button"
    class="quiet"
    data-attr:disabled="!$$view.canAvoid"
    data-on:click="@avoid()"
  >Evitar a sala</button>
`

const playAgainButton = (html: TaggedLiteral) => html`
  <button type="button" class="primary" data-on:click="@restart()">Jogar de novo</button>
`

/**
 * A mesa, lida do signal `$$view` do componente que a desenha. Quem joga também precisa
 * das ações `@take`, `@avoid` e `@restart`; quem assiste não recebe nenhum botão.
 */
export const board = (html: TaggedLiteral, role: 'player' | 'viewer') => {
  const plays = role === 'player'
  return html`
    <section class="health" aria-label="Vida">
      <p class="health-count">
        <strong data-text="$$view.health"></strong> de ${MAX_HEALTH} de vida
      </p>
      <div class="tally" aria-hidden="true">
        ${Array.from(
          { length: MAX_HEALTH },
          (_, i) => html`<span data-class:spent="$$view.health <= ${i}"></span>`,
        )}
      </div>
    </section>

    <p class="message" role="status" data-text="$$view.message"></p>

    <section class="room" aria-label="Sala">
      <template data-for="slot in $$view.room">
        <div class="slot" data-class:empty="!slot.filled">
          <playing-card
            data-show="slot.filled"
            data-attr:suit="slot.card.suit"
            data-attr:rank="slot.card.rank"
            data-attr:value="slot.card.value"
          ></playing-card>
          ${plays && choices(html)}
        </div>
      </template>
    </section>

    <section class="turn" data-show="$$view.status === 'playing'">
      <p data-text="$$view.turnHint"></p>
      ${plays && avoidButton(html)}
    </section>

    <section class="ending" data-show="$$view.status !== 'playing'">
      <p>Pontuação <strong data-text="$$view.score"></strong></p>
      ${plays && playAgainButton(html)}
    </section>

    <section class="belongings">
      <div class="pile">
        <div class="card-back" aria-hidden="true"></div>
        <p><strong data-text="$$view.dungeonCount"></strong> na masmorra</p>
        <p><strong data-text="$$view.discardCount"></strong> no descarte</p>
      </div>
      <div class="arsenal">
        <p class="unarmed" data-show="!$$view.armed">Sem arma. Ouros são armas.</p>
        <div class="weapon" data-show="$$view.armed">
          <playing-card
            data-attr:suit="$$view.weapon.suit"
            data-attr:rank="$$view.weapon.rank"
            data-attr:value="$$view.weapon.value"
          ></playing-card>
          <template data-for="monster in $$view.slain">
            <playing-card
              class="slain"
              data-attr:suit="monster.suit"
              data-attr:rank="monster.rank"
              data-attr:value="monster.value"
            ></playing-card>
          </template>
        </div>
        <p class="reach" data-text="$$view.weaponReach"></p>
      </div>
    </section>

    ${historyPanel(html)}
  `
}
