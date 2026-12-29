import '../components/match-curve'
import '../regicide/castle-table'
import '../regicide/regicide.css'
import '../scoundrel/dungeon-table'
import '../scoundrel/scoundrel.css'
import type { CardFace } from '../components/card-mat'
import { calm } from '../effects/calm'
import { eraseMatches, type PastMatch } from '../match-archive'
import { rocket, type TaggedLiteral } from '../vendor/datastar-rocket.js'
import { linkToDetails } from './link'
import { openPast } from './open-past'
import type { PastPlay } from './past-game'
import { GAME_NAMES, whenText } from './view'

/** Tempo para ver uma jogada antes da seguinte. */
const PLAY_MS = 2200

const SUIT_MARK: Readonly<Record<string, string>> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  jester: '★',
}

const chip = (html: TaggedLiteral, { rank, suit, light }: CardFace) => html`
  <span class="chip" style="${`--light: ${light}`}"><b>${rank}</b>${SUIT_MARK[suit] ?? ''}</span>
`

/** Quem usa teclado ou leitor de tela anda pela curva, que diz a mesma coisa num controle só. */
const playButton = (
  html: TaggedLiteral,
  { cards, label }: PastPlay,
  step: number,
) => html`
  <button
    type="button"
    tabindex="-1"
    data-step="${step}"
    data-class:current="${`$$step === ${step}`}"
    data-on:click="${`@goTo(${step})`}"
  >${cards.length > 0 ? cards.map((card) => chip(html, card)) : html`<span class="label">${label}</span>`}</button>
`

const tableOf = (html: TaggedLiteral, { game, players }: PastMatch) =>
  game === 'scoundrel'
    ? html`<dungeon-table class="full-table" data-attr:view="$$view"></dungeon-table>`
    : html`<castle-table
        class="full-table"
        solo="${players.length === 0}"
        data-attr:view="$$view"
        data-attr:players="$$players"
      ></castle-table>`

/** Quem cria este elemento já conferiu que a partida abre. */
const shownMatch = ({ match }: { readonly match: unknown }) => match as PastMatch

/** Revê uma partida, jogada por jogada, na mesma mesa em que ela foi jogada. */
rocket('match-player', {
  mode: 'light',
  props: ({ json }) => ({ match: json }),
  setup: ({ $$, props, action, cleanup }) => {
    const match = shownMatch(props)
    const past = openPast(match)
    const last = past.plays.length - 1
    let timer: ReturnType<typeof setTimeout> | undefined

    $$.hand_seat = match.seat
    $$.running = false
    $$.erasing = false

    const show = (step: number) => {
      $$.step = step
      $$.view = past.viewAt(step, $$.hand_seat)
      $$.players = past.playersAt(step)
      $$.text = past.plays[step]?.text ?? ''
    }

    const pause = () => {
      clearTimeout(timer)
      $$.running = false
    }

    const advance = () => {
      if ($$.step >= last) return pause()
      show($$.step + 1)
      timer = setTimeout(advance, PLAY_MS)
    }

    action('goTo', (_context, step: number) => {
      pause()
      show(Math.max(0, Math.min(last, step)))
    })
    action('run', () => {
      if ($$.running) return pause()
      $$.running = true
      if ($$.step < last) return advance()
      show(0)
      timer = setTimeout(advance, PLAY_MS)
    })
    action('seeHand', (_context, seat: number) => {
      $$.hand_seat = seat
      show($$.step)
    })
    // Não há como desfazer, então pede um segundo clique.
    action('erase', async () => {
      if (!$$.erasing) {
        $$.erasing = true
        return
      }
      try {
        await eraseMatches([match])
        location.hash = linkToDetails(match.game)
      } catch (error) {
        console.error('Falha ao apagar a partida', error)
        $$.text = 'A partida não foi apagada. Recarregue a página e tente de novo.'
      }
    })
    cleanup(pause)
    show(0)
  },
  onFirstRender: ({ $$, host, effect }) => {
    const strip = host.querySelector<HTMLElement>('.strip')
    // A jogada à vista fica sempre no meio da fita.
    effect(() => {
      const button = strip?.querySelector<HTMLElement>(`[data-step="${$$.step}"]`)
      if (!strip || !button) return
      strip.scrollTo({
        left: button.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2,
        behavior: calm.matches ? 'auto' : 'smooth',
      })
    })
  },
  render: ({ html, props }) => {
    const match = shownMatch(props)
    const { plays, curve, hands, result } = openPast(match)
    const last = plays.length - 1
    return html`
      <main class="${`${match.game} game-screen review`}" data-game="${match.game}">
        <h1 class="sr-only">${GAME_NAMES[match.game]}: ${result}, ${whenText(match.playedAt, new Date())}</h1>
        ${tableOf(html, match)}
        <section class="deck" aria-label="Rever a partida">
          <a class="back" href="${linkToDetails(match.game)}">Partidas</a>
          <p class="play-text" role="status" data-text="$$text"></p>
          <button
            type="button"
            class="erase"
            data-on:click="@erase()"
            data-on:blur="$$erasing = false"
            data-text="$$erasing ? 'Apagar mesmo?' : 'Apagar'"
          ></button>
          <div class="overview">
            <match-curve values="${JSON.stringify(curve)}"></match-curve>
            <i data-style:translate="${`$$step / ${Math.max(1, last)} * 100 + '%'`}"></i>
            <input
              type="range"
              min="0"
              max="${last}"
              aria-label="Jogada"
              data-attr:value="$$step"
              data-effect="el.value = $$step"
              data-attr:aria-valuetext="$$step + '. ' + $$text"
              data-on:input="@goTo(Number(el.value))"
            />
          </div>
          <div class="strip" aria-hidden="true">
            ${plays.map((play, step) => playButton(html, play, step))}
          </div>
          <div class="keys">
            <button type="button" aria-label="Jogada anterior" data-attr:disabled="$$step === 0" data-on:click="@goTo($$step - 1)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 4v16L7 12zM5 4h2.500v16H5z" /></svg>
            </button>
            <button type="button" class="run" data-attr:aria-label="$$running ? 'Parar' : 'Reproduzir'" data-class:running="$$running" data-on:click="@run()">
              <svg class="start" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v18l14-9z" /></svg>
              <svg class="stop" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4.500v16H6zM13.500 4H18v16h-4.500z" /></svg>
            </button>
            <button type="button" aria-label="Próxima jogada" data-attr:disabled="${`$$step === ${last}`}" data-on:click="@goTo($$step + 1)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4v16l11-8zM16.500 4H19v16h-2.500z" /></svg>
            </button>
            <select
              aria-label="De quem é a mão à vista"
              data-attr:hidden="${String(hands.length === 0)}"
              data-on:change="@seeHand(Number(el.value))"
            >
              ${hands.map(
                ({ seat, name }) =>
                  html`<option value="${seat}" selected="${seat === match.seat}">${name}</option>`,
              )}
            </select>
            <span class="count" data-text="${`$$step + ' de ${last}'`}"></span>
          </div>
        </section>
      </main>
    `
  },
})
