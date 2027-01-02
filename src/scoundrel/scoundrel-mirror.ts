import './dungeon-table'
import './scoundrel.css'
import '../components/local-access-help'
import {
  endingScreen,
  helpHint,
  otherGamesLink,
  setupGameScreen,
} from '../components/game-screen'
import { menuIcon } from '../components/menu-icon'
import { rulesButton, rulesSheet } from '../components/rules-sheet'
import { historyPanel } from '../history'
import { inspectReceived } from '../inspection'
import { NO_SUMMARY } from '../match-summary'
import { canConnect, type HostStatus, unlessOffline } from '../net/host-room'
import { watchBroadcast } from '../net/mirror'
import { rocket } from '../vendor/datastar-rocket.js'
import { howToPlay } from './how-to-play'
import type { GameView } from './view'

const STATUS_TEXT: Record<HostStatus, string> = {
  searching: 'Procurando a partida. Confirme que o jogador está transmitindo.',
  live: 'Ao vivo',
  'host-away': 'O jogador saiu. A partida volta sozinha se ele retornar.',
  blocked: 'A conexão direta com o jogador falhou.',
  unreachable: 'Sem acesso aos servidores de encontro. Verifique a internet.',
  offline: 'Você está sem internet. A partida aparece quando a conexão voltar.',
  'newer-version':
    'Esta partida usa uma versão mais nova do app. Volte ao início e toque em Atualizar.',
  'older-version':
    'O jogador está com uma versão antiga do app. Peça para a pessoa atualizar.',
}

/** O que a tela lê enquanto a primeira view não chega. */
const WAITING: Pick<GameView, 'status' | 'history' | 'ending'> = {
  status: 'playing',
  history: [],
  ending: { title: '', text: '' },
}

rocket('scoundrel-mirror', {
  mode: 'light',
  props: ({ string }) => ({ room: string }),
  setup: ({ $$, props, action, cleanup, host }) => {
    $$.view = WAITING
    $$.has_view = false
    $$.live = false
    $$.blocked = false
    $$.status = STATUS_TEXT[unlessOffline('searching')]

    const screen = setupGameScreen({ $$, action, cleanup, host })

    const show = (view: GameView) => {
      $$.view = view
      // A versão anterior do app não manda a conta do fim.
      screen.summarize(view.summary ?? NO_SUMMARY)
      $$.has_view = true
    }

    if (!canConnect()) {
      $$.status = 'Para assistir, abra este link por HTTPS ou localhost.'
      return
    }
    try {
      const leave = watchBroadcast(props.room, {
        onView: (view) => {
          inspectReceived(view)
          if (!$$.ended || view.status !== 'playing') {
            show(view)
            return
          }
          // O jogador começou outra partida.
          screen.renew(() => show(view))
        },
        onStatus: (status) => {
          $$.live = status === 'live'
          $$.blocked = status === 'blocked'
          $$.status = STATUS_TEXT[status]
        },
      })
      cleanup(leave)
    } catch (error) {
      console.error('Falha ao entrar na sala', error)
      $$.status = 'Este link não é válido. Peça um novo ao jogador.'
    }
  },
  render: ({ html }) => html`
    <main class="scoundrel game-screen">
      <h1 class="sr-only">Scoundrel ao vivo</h1>
      <dungeon-table
        class="full-table"
        data-attr:view="$$view"
        data-on:menu="@openMenu()"
        data-on:over="@end()"
      ></dungeon-table>
      ${endingScreen(html)}
      <dialog class="menu" aria-label="Histórico da partida">
        <button type="button" class="primary" data-on:click="@closeMenu()">${menuIcon(html, 'resume')}<span>Voltar à mesa</span></button>
        ${rulesButton(html)}
        ${otherGamesLink(html)}
        ${helpHint(html)}
        ${historyPanel(html)}
      </dialog>
      ${rulesSheet(html, howToPlay)}
      <div class="watch-status" data-class:live="$$live" data-class:alone="!$$has_view">
        <p role="status" data-text="$$status"></p>
        <local-access-help data-attr:blocked="$$blocked"></local-access-help>
        <a class="button-link quiet" href="#" data-attr:hidden="$$has_view">Outros jogos</a>
      </div>
    </main>
  `,
})
