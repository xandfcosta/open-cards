import './dungeon-table'
import './scoundrel.css'
import { changeScreen } from '../effects/screen-change'
import { historyPanel } from '../history'
import { inspectReceived } from '../inspection'
import { canConnect, type HostStatus } from '../net/host-room'
import { watchBroadcast } from '../net/mirror'
import { rocket } from '../vendor/datastar-rocket.js'
import { endingScreen } from './ending'
import type { GameView } from './view'

const STATUS_TEXT: Record<HostStatus, string> = {
  searching: 'Procurando a partida. Confirme que o jogador está transmitindo.',
  live: 'Ao vivo',
  'host-away': 'O jogador saiu. A partida volta sozinha se ele retornar.',
  blocked: 'A rede bloqueou a conexão direta com o jogador. Tente outra rede.',
  unreachable: 'Sem acesso aos servidores de encontro. Verifique a internet.',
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
    $$.ended = false
    $$.live = false
    $$.status = STATUS_TEXT.searching

    const menu = () => host.querySelector<HTMLDialogElement>('dialog')
    action('openMenu', () => menu()?.showModal())
    action('closeMenu', () => menu()?.close())
    action('end', () => {
      if (!$$.ended)
        changeScreen('fall', () => {
          $$.ended = true
        })
    })

    const show = (view: GameView) => {
      $$.view = view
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
          changeScreen('lift', () => {
            $$.ended = false
            show(view)
          })
        },
        onStatus: (status) => {
          $$.live = status === 'live'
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
    <main class="scoundrel watching">
      <h1 class="sr-only">Scoundrel ao vivo</h1>
      <dungeon-table
        data-attr:view="$$view"
        data-on:menu="@openMenu()"
        data-on:over="@end()"
      ></dungeon-table>
      ${endingScreen(html)}
      <dialog class="menu" aria-label="Histórico da partida">
        <button type="button" class="primary" data-on:click="@closeMenu()">Voltar à mesa</button>
        ${historyPanel(html)}
      </dialog>
      <p
        class="watch-status"
        role="status"
        data-class:live="$$live"
        data-class:alone="!$$has_view"
        data-text="$$status"
      ></p>
    </main>
  `,
})
