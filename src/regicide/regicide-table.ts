import './regicide.css'
import { linkCopier } from '../copy-link'
import { inspectReceived } from '../inspection'
import { canConnect } from '../net/host-room'
import { linkTo } from '../net/room-link'
import { rocket } from '../vendor/datastar-rocket.js'
import { board } from './board'
import type { Command } from './engine'
import type { SeatMatch } from './seat'
import { commandFor, toggleCard } from './selection'
import type { TablePlayer, TableRequest, TableUpdate } from './table'
import {
  claimTable,
  forgetTable,
  hostTable,
  joinTable,
  loadTable,
  type SessionHandlers,
  type TableSession,
} from './table-session'
import { lobbyPlayers, matchPlayers, REFUSAL_TEXT, STATUS_TEXT } from './table-view'
import { toView } from './view'

const NAME_KEY = 'player:name'

/** A mesa de 2 a 4 jogadores. Sem `room`, este navegador a conduz. */
rocket('regicide-table', {
  mode: 'light',
  props: ({ string }) => ({ room: string }),
  setup: ({ $$, props, action, cleanup }) => {
    const hosting = props.room === ''
    let session: TableSession | null = null
    let match: SeatMatch | null = null
    let players: readonly TablePlayer[] = []
    let selected: readonly string[] = []

    $$.hosting = hosting
    $$.stage = 'waiting'
    $$.needs_name = false
    $$.closing = false
    $$.player_name = localStorage.getItem(NAME_KEY) ?? ''
    $$.players = []
    $$.link = ''
    $$.status = ''
    $$.notice = ''
    $$.copy_notice = ''

    const copy = linkCopier((notice) => {
      $$.copy_notice = notice
    })

    const show = () => {
      if (!match) return
      $$.view = toView(match, selected, { names: players.map((p) => p.name) })
      $$.players = matchPlayers(players, match.state)
    }

    const handlers: SessionHandlers = {
      onStatus: (status) => {
        $$.status = STATUS_TEXT[status]
      },
      onUpdate: (update: TableUpdate) => {
        inspectReceived(update)
        if (update.stage === 'playing') {
          // Alguém pode só ter saído ou voltado: a escolha em andamento continua.
          if (update.match.entries.length !== match?.entries.length) selected = []
          match = update.match
          players = update.players
          show()
        }
        if (update.stage === 'lobby')
          $$.players = lobbyPlayers(update.players, update.seat)
        $$.needs_name = update.stage === 'lobby' && update.seat === -1
        $$.stage = update.stage
      },
    }

    const request = async (message: TableRequest | Command) => {
      const reply = await session?.request(message)
      $$.notice = reply && !reply.ok ? REFUSAL_TEXT[reply.reason] : ''
    }

    const host = async (name: string) => {
      if (!(await claimTable())) {
        $$.status = 'Sua mesa já está aberta em outra aba. Continue por lá.'
        return
      }
      const hosted = await hostTable(name, handlers)
      session = hosted
      $$.link = linkTo(location.href, 'join', hosted.roomId)
    }

    action('enter', async (_context, typed: string) => {
      const name = typed.trim()
      if (!name) {
        $$.notice = REFUSAL_TEXT['invalid-name']
        return
      }
      localStorage.setItem(NAME_KEY, name)
      $$.notice = ''
      if (session) return request({ type: 'sit', name })
      $$.needs_name = false
      return host(name)
    })
    action('start', () => request({ type: 'start' }))
    // Encerrar acaba com a partida de todos, então pede um segundo clique.
    action('closeTable', () => {
      if (!$$.closing) {
        $$.closing = true
        return
      }
      forgetTable()
      location.reload()
    })
    action('copyLink', () => copy($$.link))
    action('toggle', (_context, cardId: string) => {
      if (!match) return
      selected = toggleCard(match.state, selected, cardId)
      show()
    })
    action('confirm', () => match && request(commandFor(match.state, selected)))
    action('yieldTurn', () => request({ type: 'yield' }))
    action('chooseNext', (_context, player: number) =>
      request({ type: 'choose-next', player }),
    )
    cleanup(() => session?.leave())

    if (!canConnect()) {
      $$.status =
        'Para jogar com outras pessoas, abra esta página por HTTPS ou localhost.'
      return
    }
    if (!hosting) {
      $$.status = STATUS_TEXT.searching
      try {
        session = joinTable(props.room, handlers)
      } catch (error) {
        console.error('Falha ao entrar na mesa', error)
        $$.status = 'Este link não é válido. Peça um novo a quem criou a mesa.'
      }
      return
    }
    const saved = loadTable()
    if (saved) void host(saved.seats[0].name)
    else $$.needs_name = true
  },
  render: ({ html }) => html`
    <main class="table">
      <header class="masthead">
        <h1>Regicide</h1>
        <div class="masthead-actions">
          <a class="button-link quiet" href="#">Outros jogos</a>
          <button
            type="button"
            class="quiet"
            data-show="$$hosting && $$link"
            data-on:click="@closeTable()"
            data-on:blur="$$closing = false"
            data-text="$$closing ? 'Encerrar para todos?' : 'Encerrar mesa'"
          ></button>
        </div>
      </header>

      <p class="table-status" role="status" data-show="$$status" data-text="$$status"></p>

      <form
        class="entry"
        data-show="$$needs_name"
        data-on:submit="evt.preventDefault(); @enter(el.elements.player.value)"
      >
        <label>
          Seu nome
          <input name="player" maxlength="20" autocomplete="nickname" data-attr:value="$$player_name" />
        </label>
        <button class="primary" data-text="$$hosting ? 'Criar mesa' : 'Entrar na mesa'"></button>
      </form>

      <section class="sharing" aria-label="Convite" data-show="$$link && $$stage === 'lobby'">
        <label>
          Link para convidar até três pessoas
          <input readonly data-attr:value="$$link" />
        </label>
        <button type="button" class="primary" data-on:click="@copyLink()">Copiar link</button>
        <p role="status" data-show="$$copy_notice" data-text="$$copy_notice"></p>
      </section>

      <p role="status" data-show="$$notice" data-text="$$notice"></p>

      <ul class="players" aria-label="Jogadores" data-show="$$players.length > 0 && $$stage !== 'closed'">
        <template data-for="player in $$players">
          <li data-class:current="player.current">
            <strong data-text="player.name"></strong>
            <span data-text="player.cards"></span>
            <span data-text="player.note"></span>
            <button
              type="button"
              class="primary"
              data-show="$$view?.choosingNext"
              data-on:click="@chooseNext(player.seat)"
            >Joga agora</button>
          </li>
        </template>
      </ul>

      <section class="orders" data-show="$$stage === 'lobby' && !$$needs_name">
        <p data-text="$$hosting ? 'Comece quando todos tiverem entrado. São de 2 a 4 jogadores.' : 'Você está na mesa. A partida começa quando quem a criou quiser.'"></p>
        <button
          type="button"
          class="primary"
          data-show="$$hosting"
          data-attr:disabled="$$players.length < 2"
          data-on:click="@start()"
        >Começar</button>
      </section>

      <p data-show="$$stage === 'closed'">
        A partida já começou sem você. Peça para entrar na próxima mesa.
      </p>

      <template data-if="$$stage === 'playing'">
        <div class="board">
          ${board(html, {
            orders: html`
              <button
                type="button"
                class="quiet"
                data-attr:disabled="!$$view.canYield"
                data-on:click="@yieldTurn()"
              >Passar a vez</button>
            `,
            ending: html`
              <button
                type="button"
                class="primary"
                data-show="$$hosting"
                data-on:click="@start()"
              >Jogar de novo</button>
              <p data-show="!$$hosting">Quem criou a mesa pode começar outra.</p>
            `,
          })}
        </div>
      </template>
    </main>
  `,
})
