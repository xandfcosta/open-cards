import { inspectReceived } from '../inspection'
import { canConnect, type HostStatus } from '../net/host-room'
import { watchBroadcast } from '../net/mirror'
import { rocket } from '../vendor/datastar-rocket.js'
import { board } from './board'

const STATUS_TEXT: Record<HostStatus, string> = {
  searching: 'Procurando a partida. Confirme que o jogador está transmitindo.',
  live: 'Ao vivo',
  'host-away': 'O jogador saiu. A partida volta sozinha se ele retornar.',
  blocked: 'A rede bloqueou a conexão direta com o jogador. Tente outra rede.',
  unreachable: 'Sem acesso aos servidores de encontro. Verifique a internet.',
}

rocket('scoundrel-mirror', {
  mode: 'light',
  props: ({ string }) => ({ room: string }),
  setup: ({ $$, props, cleanup }) => {
    $$.has_view = false
    $$.live = false
    $$.status = STATUS_TEXT.searching

    if (!canConnect()) {
      $$.status = 'Para assistir, abra este link por HTTPS ou localhost.'
      return
    }
    try {
      const leave = watchBroadcast(props.room, {
        onView: (view) => {
          inspectReceived(view)
          $$.view = view
          $$.has_view = true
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
    <main class="table watching">
      <header class="masthead">
        <h1>Scoundrel</h1>
        <p class="watch-status" role="status" data-class:live="$$live" data-text="$$status"></p>
      </header>
      <template data-if="$$has_view">
        <div class="board">${board(html, 'viewer')}</div>
      </template>
    </main>
  `,
})
