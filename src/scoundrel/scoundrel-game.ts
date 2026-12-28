import { seededRandom } from '../cards'
import { rocket } from '../vendor/datastar-rocket.js'
import {
  applyCommand,
  type Command,
  type FightMode,
  type GameState,
  MAX_HEALTH,
  newGame,
} from './engine'
import { describeEvents, toView } from './view'

const WELCOME = 'Atravesse a masmorra inteira sem perder toda a vida.'

const randomSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0

rocket('scoundrel-game', {
  mode: 'light',
  setup: ({ $$, action }) => {
    let state: GameState

    const restart = () => {
      state = newGame(seededRandom(randomSeed()))
      $$.view = toView(state, WELCOME)
    }

    const send = (command: Command) => {
      const result = applyCommand(state, command)
      // Só um clique atrasado chega aqui: a tela oferece apenas jogadas válidas.
      if (!result.ok) return
      state = result.state
      $$.view = toView(state, describeEvents(result.events))
    }

    action('take', (_context, cardId: string, fight: FightMode) =>
      send({ type: 'take', cardId, fight }),
    )
    action('avoid', () => send({ type: 'avoid' }))
    action('restart', restart)

    restart()
  },
  render: ({ html }) => html`
    <main class="table">
      <header class="masthead">
        <h1>Scoundrel</h1>
        <button type="button" class="quiet" data-on:click="@restart()">Nova partida</button>
      </header>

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
          </div>
        </template>
      </section>

      <section class="turn" data-show="$$view.status === 'playing'">
        <p data-text="$$view.turnHint"></p>
        <button
          type="button"
          class="quiet"
          data-attr:disabled="!$$view.canAvoid"
          data-on:click="@avoid()"
        >Evitar a sala</button>
      </section>

      <section class="ending" data-show="$$view.status !== 'playing'">
        <p>Pontuação <strong data-text="$$view.score"></strong></p>
        <button type="button" class="primary" data-on:click="@restart()">Jogar de novo</button>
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
    </main>
  `,
})
