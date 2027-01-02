import './castle-table'
import './regicide.css'
import '../past/share-match'
import '../components/copy-link'
import '../components/local-access-help'
import '../components/qr-code'
import { drawArtwork } from '../components/artwork'
import {
  deviceControls,
  endingScreen,
  findPart,
  giveUpButton,
  helpHint,
  otherGamesLink,
  setupGameScreen,
  unsavedNotice,
} from '../components/game-screen'
import { menuIcon } from '../components/menu-icon'
import { rulesButton, rulesSheet } from '../components/rules-sheet'
import { stayAwake } from '../effects/stay-awake'
import { historyPanel } from '../history'
import { inspectReceived } from '../inspection'
import { NO_SUMMARY } from '../match-summary'
import type { Connections } from '../net/connection'
import { canConnect, whenOnline } from '../net/host-room'
import { linkTo } from '../net/room-link'
import { rocket } from '../vendor/datastar-rocket.js'
import { BACK } from './art'
import { tables } from './browser-tables'
import type { Command } from './engine'
import { howToPlay } from './how-to-play'
import { pingMark } from './ping-mark'
import { NOBODY } from './seat'
import { commandFor } from './selection'
import { regicideSummary } from './summary'
import {
  MIN_PLAYERS,
  type TablePlayer,
  type TableRequest,
  type TableUpdate,
} from './table'
import {
  BLANK_SCREEN,
  chooseCard,
  followTable,
  isRenewed,
  type TableScreen,
  titleOf,
} from './table-screen'
import type { HostedSession, SessionHandlers, TableSession } from './table-session'
import {
  adviceFor,
  lobbyPlayers,
  lobbySeats,
  matchPlayers,
  REFUSAL_TEXT,
  STATUS_TEXT,
  withoutHost,
} from './table-view'
import { type GameView, toView } from './view'

const NAME_KEY = 'player:name'

/** O que a tela lê enquanto a partida não começa. */
const WAITING: Pick<GameView, 'status' | 'history' | 'ending'> = {
  status: 'playing',
  history: [],
  ending: { title: '', text: '' },
}

const TITLE = 'Regicide'
/** Só quem conduz a mesa tem o link dela, e a saída dele mexe com todos: antes, ele escolhe como sair. */
const LEAVE = '$$link && (evt.preventDefault(), @askToLeave())'

/** A mesa de 2 a 4 jogadores. Sem `room`, este navegador a conduz. */
rocket('regicide-table', {
  mode: 'light',
  props: ({ string }) => ({ room: string }),
  setup: ({ $$, props, action, cleanup, host: element }) => {
    const screen = setupGameScreen({ $$, action, cleanup, host: element })
    const hosting = props.room === ''
    let session: TableSession | null = null
    /** A mesma sessão, quando é este navegador que conduz a mesa. */
    let hosted: HostedSession | null = null
    let table = BLANK_SCREEN
    let left = false
    let awake = false
    /** Só um convidado perde de vista quem conduz a mesa. */
    let hostAway = false
    let connections: Connections = new Map()

    $$.view = WAITING
    $$.hosting = hosting
    $$.couch = false
    $$.wants_couch = false
    $$.leads = false
    $$.leader = ''
    $$.closed_text = ''
    $$.advice = ''
    $$.stage = 'waiting'
    $$.needs_name = false
    $$.closing = false
    $$.player_name = localStorage.getItem(NAME_KEY) ?? ''
    $$.players = []
    $$.seats = lobbySeats([])
    $$.link = ''
    $$.status = ''
    $$.blocked = false
    $$.notice = ''

    const drawPeople = () => {
      const { lobby, match, players } = table
      // Fora do modo sofá, quem lidera é sempre quem conduz a mesa.
      const hostName = $$.couch ? '' : $$.leader
      const links = { connections, hostName }
      const present = (seated: readonly TablePlayer[]) =>
        hostAway ? withoutHost(seated, hostName) : seated
      if (lobby)
        $$.seats = lobbySeats(lobbyPlayers(present(lobby.players), lobby.seat, links))
      if (match) $$.players = matchPlayers(present(players), match.state, links)
    }

    const draw = () => {
      const { stage, lobby, match, players, journal, selected, cue, cueIsNew } = table
      $$.couch = table.couch
      $$.leads = table.leads
      $$.leader = table.leader
      $$.closed_text = table.closedText
      $$.notice = table.notice
      document.title = titleOf(table, TITLE)
      if (match) {
        const names = players.map(({ name }) => name)
        $$.view = toView(match, selected, { names, cue, cueIsNew })
        $$.needs_name = false
        if (journal)
          screen.summarize(regicideSummary(journal), {
            game: 'regicide',
            players: names,
            seat: match.state.seat,
            journal,
          })
        // A versão anterior do app não manda a partida no fim.
        else screen.summarize(NO_SUMMARY)
      }
      if (lobby) {
        $$.advice = adviceFor(lobby, hosting && lobby.couch)
        $$.needs_name = lobby.seat === NOBODY && !hosting
      }
      drawPeople()
      $$.stage = stage
    }

    const show = (next: TableScreen) => {
      const renewed = isRenewed(table, next)
      table = next
      // A animação começa depois, e desenha o que valer então.
      if (renewed) screen.renew(draw)
      else draw()
    }

    const say = (notice: string) => {
      table = { ...table, notice }
      $$.notice = notice
    }

    /** Celular que apaga sai da sala, e um bot assumiria o lugar. */
    const keepAwake = () => {
      if (awake || left) return
      awake = true
      cleanup(stayAwake())
    }

    const handlers: SessionHandlers = {
      onStatus: (status) => {
        $$.status = STATUS_TEXT[status]
        $$.blocked = status === 'blocked' || status === 'guest-blocked'
        hostAway = status === 'host-away' || status === 'offline'
        if (hostAway) connections = new Map()
        if (status === 'failed') {
          session = null
          $$.needs_name = true
        }
        drawPeople()
      },
      onConnections: (measured) => {
        connections = measured
        drawPeople()
      },
      onUpdate: (update: TableUpdate) => {
        inspectReceived(update)
        if (update.stage === 'playing') keepAwake()
        show(followTable(table, update))
      },
    }

    const request = async (message: TableRequest | Command) => {
      const reply = await session?.request(message)
      say(reply && !reply.ok ? REFUSAL_TEXT[reply.reason] : '')
    }

    const host = (name: string | null) => {
      hosted = tables.host(name, {
        ...handlers,
        onOpen: (roomId) => {
          $$.link = linkTo(location.href, 'join', roomId)
          if ($$.couch) keepAwake()
        },
      })
      session = hosted
    }

    /** Antes de criar a mesa, já se sabe que ela não vai abrir sem internet. */
    const warnOffline = async () => {
      if (navigator.onLine) return
      $$.status = STATUS_TEXT.offline
      await whenOnline()
      $$.status = ''
    }

    action('enter', async (_context, typed: string) => {
      if ($$.wants_couch) {
        $$.needs_name = false
        return host(null)
      }
      const name = typed.trim()
      if (!name) {
        say(REFUSAL_TEXT['invalid-name'])
        return
      }
      localStorage.setItem(NAME_KEY, name)
      say('')
      if (session) return request({ type: 'sit', name })
      $$.needs_name = false
      return host(name)
    })
    const qrSheet = () => findPart<HTMLDialogElement>(element, '.qr-sheet')
    action('openQr', () => qrSheet().showModal())
    action('closeQr', () => qrSheet().close())
    action('start', () => {
      screen.closeMenu()
      return request({ type: 'start' })
    })
    const leaveSheet = () => findPart<HTMLDialogElement>(element, '.leave-sheet')
    action('askToLeave', () => leaveSheet().showModal())
    action('stay', () => leaveSheet().close())
    action('closeTable', async () => {
      $$.closing = true
      await hosted?.close()
      location.hash = ''
    })
    action('toggle', (_context, cardId: string) => show(chooseCard(table, cardId)))
    action('confirm', () => {
      const { match, selected } = table
      return match && request(commandFor(match.state, selected))
    })
    action('yieldTurn', () => request({ type: 'yield' }))
    action('chooseNext', (_context, player: number) =>
      request({ type: 'choose-next', player }),
    )
    cleanup(() => {
      left = true
      session?.leave()
    })

    if (!canConnect()) {
      $$.status =
        'Para jogar com outras pessoas, abra esta página por HTTPS ou localhost.'
      return
    }
    if (!hosting) session = tables.join(props.room, handlers)
    else if (tables.hasSaved()) host($$.player_name)
    else {
      $$.needs_name = true
      void warnOffline()
    }
  },
  render: ({ html }) => html`
    <main class="regicide game-screen">
      <h1 class="sr-only">Regicide com amigos</h1>
      <castle-table
        class="full-table"
        data-attr:screen="!$$couch ? 'whole' : $$hosting ? 'tv' : 'pad'"
        data-attr:view="$$view"
        data-attr:players="$$players"
        data-attr:notice="$$notice"
        data-on:toggle="@toggle(evt.detail.cardId)"
        data-on:confirm="@confirm()"
        data-on:aside="@yieldTurn()"
        data-on:next="@chooseNext(evt.detail.player)"
        data-on:menu="@openMenu()"
        data-on:over="@end()"
      ></castle-table>
      <p
        class="table-status"
        role="status"
        data-show="$$stage === 'playing' && $$status"
        data-text="$$status"
      ></p>

      ${endingScreen(
        html,
        html`<div class="actions">
            <button
              type="button"
              class="primary"
              data-attr:hidden="!$$leads"
              data-on:click="@start()"
            >Jogar de novo</button>
            <share-match data-attr:match="$$finished"></share-match>
            <a class="button-link quiet" href="#" data-on:click="${LEAVE}">Outros jogos</a>
          </div>
          <p
            data-attr:hidden="$$leads"
            data-text="$$leader ? $$leader + ' pode começar outra.' : ''"
          ></p>`,
      )}

      <section class="lobby" aria-label="Antes da partida" data-attr:hidden="$$stage === 'playing'">
        <header>
          <a class="icon-button" href="#" aria-label="Sair para outros jogos" title="Sair para outros jogos" data-on:click="${LEAVE}">${menuIcon(html, 'leave')}</a>
          <h2>Regicide</h2>
          <button type="button" class="icon-button" aria-label="Como jogar" title="Como jogar" data-on:click="@openRules()">${menuIcon(html, 'rules')}</button>
        </header>
        <p role="status" data-attr:hidden="!$$status" data-text="$$status"></p>
        <local-access-help data-attr:blocked="$$blocked"></local-access-help>
        <p
          data-attr:hidden="$$stage !== 'closed'"
          data-text="$$closed_text"
        ></p>

        <form
          data-attr:hidden="!$$needs_name"
          data-on:submit="evt.preventDefault(); @enter(el.elements.player.value)"
        >
          <fieldset class="modes" data-attr:hidden="!$$hosting">
            <legend>Onde a mesa aparece?</legend>
            <label>
              <input type="radio" name="mode" value="each" checked data-on:change="$$wants_couch = false" />
              <strong>Em cada aparelho</strong>
              <span>Cada um vê a mesa e a própria mão. Serve para jogar à distância.</span>
            </label>
            <label>
              <input type="radio" name="mode" value="couch" data-on:change="$$wants_couch = true" />
              <strong>Nesta tela, para todos</strong>
              <span>Para uma TV ou um computador na sala. Cada um joga com as cartas no celular.</span>
            </label>
          </fieldset>
          <label data-attr:hidden="$$wants_couch">
            Seu nome
            <input name="player" maxlength="20" autocomplete="nickname" data-attr:value="$$player_name" />
          </label>
          <button class="primary" data-text="$$hosting ? 'Criar mesa' : 'Entrar na mesa'"></button>
        </form>

        <div class="waiting" data-attr:hidden="$$stage !== 'lobby'">
          <ul class="seats" aria-label="Lugares na mesa">
            <template data-for="seat in $$seats">
              <li data-class:taken="seat.name !== ''" data-class:you="seat.you">
                ${drawArtwork(html, BACK)}
                <strong>
                  <b data-text="seat.name || 'Livre'"></b>
                  <em data-attr:hidden="!seat.you">você</em>
                </strong>
                <div>
                  <i class="link" role="img" data-attr:data-link="seat.link" data-attr:aria-label="seat.linkText"></i>
                  <span class="note" data-text="seat.note"></span>
                  ${pingMark(html, 'seat')}
                </div>
              </li>
            </template>
          </ul>
          <div class="invite" data-attr:hidden="!$$link">
            <button type="button" aria-label="Ampliar o QR code" data-on:click="@openQr()">
              <qr-code label="QR code do convite para a mesa" data-attr:link="$$link"></qr-code>
            </button>
            <p data-text="$$couch ? 'Aponte a câmera do celular para jogar.' : 'Aponte a câmera de outro celular ou mande o link.'"></p>
            <copy-link data-attr:link="$$link"></copy-link>
          </div>
        </div>

        <p
          class="advice"
          data-attr:hidden="!$$advice || $$stage !== 'lobby' || $$needs_name"
          data-text="$$advice"
        ></p>
        <p role="alert" data-attr:hidden="!$$notice" data-text="$$notice"></p>
        <div class="actions">
          <button
            type="button"
            class="primary"
            data-attr:hidden="!$$leads || $$stage !== 'lobby'"
            data-attr:disabled="$$seats.filter((seat) => seat.name !== '').length < ${MIN_PLAYERS}"
            data-on:click="@start()"
          >Começar</button>
        </div>
      </section>

      <dialog class="menu" aria-label="Menu da mesa" data-on:close="@unpause()">
        <h2>Mesa</h2>
        <button type="button" class="primary" data-on:click="@closeMenu()">${menuIcon(html, 'resume')}<span>Voltar à partida</span></button>
        ${rulesButton(html)}
        ${deviceControls(html)}
        ${giveUpButton(html, '@start()', '$$leads')}
        ${otherGamesLink(html, LEAVE)}
        ${helpHint(html)}
        ${historyPanel(html)}
      </dialog>
      <dialog class="menu leave-sheet" aria-label="Sair da mesa">
        <h2>Sair da mesa?</h2>
        <a class="button-link quiet" href="#">
          Sair e guardar a mesa
          <small>Os outros esperam você voltar, e o link continua o mesmo.</small>
        </a>
        <button type="button" class="quiet" data-attr:disabled="$$closing" data-on:click="@closeTable()">
          Encerrar para todos
          <small>A mesa acaba, e o link deixa de valer.</small>
        </button>
        <button type="button" class="primary" data-on:click="@stay()">Ficar</button>
      </dialog>
      <dialog class="menu qr-sheet" aria-label="QR code do convite">
        <qr-code label="QR code do convite para a mesa" data-attr:link="$$link"></qr-code>
        <div>
          <p>Aponte a câmera de outro celular para entrar na mesa.</p>
          <button type="button" class="primary" data-on:click="@closeQr()">Voltar</button>
        </div>
      </dialog>
      ${unsavedNotice(html)}
      ${rulesSheet(html, howToPlay('friends'))}
    </main>
  `,
})
