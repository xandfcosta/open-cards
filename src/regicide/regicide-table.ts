import './castle-table'
import './regicide.css'
import '../components/copy-link'
import '../components/qr-code'
import {
  deviceControls,
  endingScreen,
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
import { canConnect, whenOnline } from '../net/host-room'
import { linkTo } from '../net/room-link'
import { rocket } from '../vendor/datastar-rocket.js'
import type { Command } from './engine'
import { howToPlay } from './how-to-play'
import { NOBODY, type SeatMatch } from './seat'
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
import {
  adviceFor,
  cueOf,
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
const CLOSE_LABEL = "$$closing ? 'Encerrar para todos?' : 'Encerrar mesa'"
const RESTARTED = 'Quem lidera a mesa desistiu da partida e começou outra.'

type LobbyUpdate = Extract<TableUpdate, { stage: 'lobby' }>

const wasAbandoned = ({ entries }: SeatMatch): boolean =>
  entries.at(-1)?.some(({ type }) => type === 'game-abandoned') ?? false

/** A mesa de 2 a 4 jogadores. Sem `room`, este navegador a conduz. */
rocket('regicide-table', {
  mode: 'light',
  props: ({ string }) => ({ room: string }),
  setup: ({ $$, props, action, cleanup, host: element }) => {
    const screen = setupGameScreen({ $$, action, cleanup, host: element })
    const hosting = props.room === ''
    let session: TableSession | null = null
    let match: SeatMatch | null = null
    let players: readonly TablePlayer[] = []
    let selected: readonly string[] = []
    let cueIsNew = false
    let left = false
    let awake = false
    let lobby: LobbyUpdate | null = null
    /** Só um convidado perde de vista quem conduz a mesa. */
    let hostAway = false

    $$.view = WAITING
    $$.hosting = hosting
    $$.couch = false
    $$.wants_couch = false
    $$.leads = false
    $$.leader = ''
    $$.waiting = false
    $$.advice = ''
    $$.stage = 'waiting'
    $$.needs_name = false
    $$.closing = false
    $$.player_name = localStorage.getItem(NAME_KEY) ?? ''
    $$.players = []
    $$.seats = lobbySeats([])
    $$.link = ''
    $$.status = ''
    $$.notice = ''

    const cueIn = ({ state }: SeatMatch) =>
      cueOf(
        state,
        players.map(({ name }) => name),
      )

    /** No modo sofá quem conduz é a TV, que não tem lugar na mesa. */
    const present = (seated: readonly TablePlayer[]) =>
      hostAway && !$$.couch ? withoutHost(seated, $$.leader) : seated

    const showLobby = () => {
      if (!lobby) return
      $$.seats = lobbySeats(lobbyPlayers(present(lobby.players), lobby.seat))
    }

    const showPlayers = () => {
      if (match) $$.players = matchPlayers(present(players), match.state)
    }

    const show = () => {
      if (!match) return
      const cue = cueIn(match)
      $$.view = toView(match, selected, {
        names: players.map((p) => p.name),
        cue,
        cueIsNew,
      })
      // Quem está em outra aba vê pelo título que é com ele.
      document.title = cue && match.state.seat !== NOBODY ? `${cue} | ${TITLE}` : TITLE
      showPlayers()
    }

    /** Celular que apaga sai da sala, e um bot assumiria o lugar. */
    const keepAwake = () => {
      if (awake || left) return
      awake = true
      cleanup(stayAwake())
    }

    /** Volta para a sala de espera, que aparece quando não há partida para esta pessoa. */
    const waitOutside = (update: Exclude<TableUpdate, { stage: 'playing' }>) => {
      $$.stage = update.stage
      $$.waiting = update.stage === 'closed' && update.waiting
      lobby = update.stage === 'lobby' ? update : null
      if (update.stage !== 'lobby') return
      showLobby()
      $$.advice = adviceFor(update, hosting && update.couch)
      $$.needs_name = update.seat === NOBODY && !hosting
    }

    const followMatch = (update: Extract<TableUpdate, { stage: 'playing' }>) => {
      keepAwake()
      // A partida largada só vai para o histórico: a próxima chega logo atrás.
      if (wasAbandoned(update.match)) return
      const another = match !== null && update.match.id !== match.id
      const interrupted = another && match?.state.status === 'playing'
      // Alguém pode só ter saído ou voltado: a escolha em andamento continua.
      const sameTurn =
        update.match.id === match?.id &&
        update.match.entries.length === match.entries.length
      if (!sameTurn) {
        selected = []
        $$.notice = ''
        const shown = match && !another ? cueIn(match) : ''
        players = update.players
        const cue = cueIn(update.match)
        // Sem antessala nem partida antes, a página acabou de abrir, e o aviso já tinha sido dado.
        const reopened = !match && $$.stage !== 'lobby'
        cueIsNew = !reopened && cue !== '' && cue !== shown
      }
      if (interrupted && !update.leads) $$.notice = RESTARTED
      match = update.match
      lobby = null
      players = update.players
      // Quem lidera a mesa começou outra partida.
      if (another) screen.renew(show)
      else show()
      $$.needs_name = false
      $$.stage = 'playing'
    }

    const handlers: SessionHandlers = {
      onStatus: (status) => {
        $$.status = STATUS_TEXT[status]
        hostAway = status === 'host-away' || status === 'offline'
        showPlayers()
        showLobby()
      },
      onUpdate: (update: TableUpdate) => {
        inspectReceived(update)
        if (update.stage !== 'closed') {
          $$.couch = update.couch
          $$.leads = update.leads
          $$.leader = update.leader
        }
        if (update.stage === 'playing') followMatch(update)
        else if (match) {
          match = null
          selected = []
          $$.notice = ''
          screen.renew(() => waitOutside(update))
        } else waitOutside(update)
      },
    }

    const request = async (message: TableRequest | Command) => {
      const reply = await session?.request(message)
      $$.notice = reply && !reply.ok ? REFUSAL_TEXT[reply.reason] : ''
    }

    /** Sem internet a sala não abre: espera ela voltar. Devolve se a pessoa ainda está aqui. */
    const connected = async (): Promise<boolean> => {
      if (navigator.onLine) return true
      $$.status = STATUS_TEXT.offline
      await whenOnline()
      $$.status = ''
      return !left
    }

    const host = async (name: string | null) => {
      if (!(await connected())) return
      if (!(await claimTable())) {
        $$.status = 'Sua mesa já está aberta em outra aba. Continue por lá.'
        return
      }
      const hosted = await hostTable(name, handlers)
      if (left) return hosted.leave()
      session = hosted
      $$.link = linkTo(location.href, 'join', hosted.roomId)
      if ($$.couch) keepAwake()
    }

    action('enter', async (_context, typed: string) => {
      if ($$.wants_couch) {
        $$.needs_name = false
        return host(null)
      }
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
    action('start', () => {
      screen.closeMenu()
      return request({ type: 'start' })
    })
    // Encerrar acaba com a partida de todos, então pede um segundo clique.
    action('closeTable', () => {
      if (!$$.closing) {
        $$.closing = true
        return
      }
      forgetTable()
      location.reload()
    })
    action('toggle', (_context, cardId: string) => {
      if (!match) return
      $$.notice = ''
      selected = toggleCard(match.state, selected, cardId)
      show()
    })
    action('confirm', () => match && request(commandFor(match.state, selected)))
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
    const join = async () => {
      if (!(await connected())) return
      $$.status = STATUS_TEXT.searching
      try {
        session = joinTable(props.room, handlers)
      } catch (error) {
        console.error('Falha ao entrar na mesa', error)
        $$.status = 'Este link não é válido. Peça um novo a quem criou a mesa.'
      }
    }
    if (!hosting) void join()
    else if (loadTable()) void host($$.player_name)
    else {
      $$.needs_name = true
      void connected()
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
            <a class="button-link quiet" href="#">Outros jogos</a>
          </div>
          <p
            data-attr:hidden="$$leads"
            data-text="$$leader ? $$leader + ' pode começar outra.' : ''"
          ></p>`,
      )}

      <section class="lobby" aria-label="Antes da partida" data-attr:hidden="$$stage === 'playing'">
        <h2>Regicide</h2>
        <p role="status" data-attr:hidden="!$$status" data-text="$$status"></p>
        <p
          data-attr:hidden="$$stage !== 'closed'"
          data-text="$$waiting ? 'A partida começou sem você. Você entra na próxima.' : 'A partida já começou sem você. Peça para entrar na próxima mesa.'"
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

        <ul class="seats" aria-label="Lugares na mesa" data-attr:hidden="$$stage !== 'lobby'">
          <template data-for="seat in $$seats">
            <li data-class:taken="seat.name !== ''">
              <strong>
                <i class="link" role="img" data-attr:data-link="seat.link" data-attr:aria-label="seat.linkText"></i>
                <b data-text="seat.name || 'Livre'"></b>
              </strong>
              <span data-text="seat.note"></span>
            </li>
          </template>
        </ul>

        <div class="invite" data-attr:hidden="!$$link || $$stage !== 'lobby'">
          <qr-code label="QR code do convite para a mesa" data-attr:link="$$link"></qr-code>
          <p data-text="$$couch ? 'Para jogar, aponte a câmera do celular para o código ou abra o link nele.' : 'Para entrar, aponte a câmera de outro celular ou mande o link.'"></p>
          <copy-link data-attr:link="$$link"></copy-link>
        </div>

        <p
          data-attr:hidden="$$stage !== 'lobby' || $$needs_name"
          data-text="$$advice"
        ></p>
        <p role="alert" data-attr:hidden="!$$notice" data-text="$$notice"></p>
        <div class="actions">
          <button
            type="button"
            class="primary"
            data-attr:hidden="!$$leads || $$stage !== 'lobby'"
            data-attr:disabled="$$seats.filter((seat) => seat.name !== '').length < 2"
            data-on:click="@start()"
          >Começar</button>
          <button
            type="button"
            class="quiet"
            data-attr:hidden="!$$hosting || $$stage !== 'lobby'"
            data-on:click="@closeTable()"
            data-on:blur="$$closing = false"
            data-text="${CLOSE_LABEL}"
          ></button>
          ${rulesButton(html)}
          <a class="button-link quiet" href="#">Outros jogos</a>
        </div>
      </section>

      <dialog class="menu" aria-label="Menu da mesa" data-on:close="@unpause()">
        <h2>Mesa</h2>
        <button type="button" class="primary" data-on:click="@closeMenu()">${menuIcon(html, 'resume')}<span>Voltar à partida</span></button>
        ${rulesButton(html)}
        ${deviceControls(html)}
        ${giveUpButton(html, '@start()', '$$leads')}
        <button
          type="button"
          class="quiet"
          data-attr:hidden="!$$hosting"
          data-on:click="@closeTable()"
          data-on:blur="$$closing = false"
        >
          ${menuIcon(html, 'leave')}
          <span data-text="${CLOSE_LABEL}"></span>
        </button>
        ${otherGamesLink(html)}
        ${helpHint(html)}
        ${historyPanel(html)}
      </dialog>
      ${unsavedNotice(html)}
      ${rulesSheet(html, howToPlay('friends'))}
    </main>
  `,
})
