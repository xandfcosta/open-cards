import './dungeon-table'
import './scoundrel.css'
import { changeScreen } from '../effects/screen-change'
import { isMuted, toggleMuted } from '../effects/sound'
import { historyPanel } from '../history'
import { inspectMatch } from '../inspection'
import { rocket } from '../vendor/datastar-rocket.js'
import { endingScreen } from './ending'
import type { Command, FightMode } from './engine'
import { scoundrelMatches } from './matches'
import { setupSharing, sharingPanel } from './sharing-panel'
import { toView } from './view'

rocket('scoundrel-game', {
  mode: 'light',
  setup: ({ $$, action, cleanup, host }) => {
    const matches = scoundrelMatches()
    let match = matches.open()
    const sharing = setupSharing({ $$, action, cleanup })

    $$.ended = false
    $$.paused = false
    $$.muted = isMuted()
    $$.can_fill_screen = document.fullscreenEnabled === true

    const show = () => {
      const view = toView(match.moment, match.journal)
      $$.view = view
      sharing.publish(view)
    }

    const begin = () => {
      inspectMatch(match)
      show()
    }

    const send = (command: Command) => {
      // Só um clique atrasado é recusado: a tela oferece apenas jogadas válidas.
      if (match.send(command).ok) show()
    }

    const menu = () => host.querySelector<HTMLDialogElement>('dialog')

    action('take', (_context, cardId: string, fight: FightMode) =>
      send({ type: 'take', cardId, fight }),
    )
    action('avoid', () => send({ type: 'avoid' }))
    action('restart', () => {
      menu()?.close()
      changeScreen($$.ended ? 'lift' : 'renew', () => {
        $$.ended = false
        match = matches.restart()
        begin()
      })
    })
    action('end', () => {
      if ($$.ended) return
      changeScreen('fall', () => {
        $$.ended = true
        host.querySelector<HTMLElement>('.ending button')?.focus({ preventScroll: true })
      })
    })
    action('openMenu', () => {
      $$.paused = true
      menu()?.showModal()
    })
    action('closeMenu', () => menu()?.close())
    action('unpause', () => {
      $$.paused = false
    })
    action('toggleSound', () => {
      $$.muted = toggleMuted()
    })
    action('fillScreen', () => {
      const change = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      change.catch((error) => console.error('Falha ao mudar para tela cheia', error))
      menu()?.close()
    })
    begin()
    sharing.resume()
  },
  render: ({ html }) => html`
    <main class="scoundrel">
      <h1 class="sr-only">Scoundrel</h1>
      <dungeon-table
        playable
        data-attr:view="$$view"
        data-attr:paused="$$paused"
        data-on:take="@take(evt.detail.cardId, evt.detail.fight)"
        data-on:avoid="@avoid()"
        data-on:menu="@openMenu()"
        data-on:over="@end()"
      ></dungeon-table>

      ${endingScreen(
        html,
        html`<div class="actions">
          <button type="button" class="primary" data-on:click="@restart()">Jogar de novo</button>
          <a class="button-link quiet" href="#">Outros jogos</a>
        </div>`,
      )}

      <dialog class="menu" aria-label="Pausa" data-on:close="@unpause()">
        <h2>Pausa</h2>
        <button type="button" class="primary" data-on:click="@closeMenu()">Continuar</button>
        <button type="button" class="quiet" data-on:click="@restart()">Nova partida</button>
        <button
          type="button"
          class="quiet"
          data-text="$$muted ? 'Ligar o som' : 'Desligar o som'"
          data-on:click="@toggleSound()"
        ></button>
        <button
          type="button"
          class="quiet"
          data-attr:hidden="!$$can_fill_screen"
          data-on:click="@fillScreen()"
        >Tela cheia</button>
        <button
          type="button"
          class="quiet"
          data-attr:disabled="$$sharing"
          data-on:click="@share()"
        >Transmitir</button>
        ${sharingPanel(html)}
        <a class="button-link quiet" href="#">Outros jogos</a>
        ${historyPanel(html)}
      </dialog>
    </main>
  `,
})
