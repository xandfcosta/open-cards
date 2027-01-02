import './app-notices.css'
import { findPart } from '../components/game-screen'
import { menuIcon } from '../components/menu-icon'
import { rocket } from '../vendor/datastar-rocket.js'
import { type InstallWay, install, onInstallable } from './install'
import { applyNewVersion, onNewVersion } from './updates'

/** Instalar o aplicativo e trocar de versão. Mora no catálogo, onde nunca há partida em andamento. */
rocket('app-notices', {
  mode: 'light',
  setup: ({ $$, action, cleanup, host }) => {
    let way: InstallWay = 'none'
    $$.can_install = false
    $$.has_update = false
    const help = () => findPart<HTMLDialogElement>(host, 'dialog')

    cleanup(
      onInstallable((next) => {
        way = next
        $$.can_install = way !== 'none'
      }),
    )
    cleanup(
      onNewVersion(() => {
        $$.has_update = true
      }),
    )
    action('install', () => {
      if (way === 'explain') help().showModal()
      else install().catch((error) => console.error('Falha ao instalar', error))
    })
    action('closeHelp', () => help().close())
    action('update', applyNewVersion)
  },
  render: ({ html }) => html`
    <button
      type="button"
      class="install"
      data-attr:hidden="!$$can_install"
      data-on:click="@install()"
    >${menuIcon(html, 'install')}<span>Instalar</span></button>
    <div class="new-version" role="status" data-attr:hidden="!$$has_update">
      <p>Há uma versão nova.</p>
      <button type="button" data-on:click="@update()">Atualizar</button>
    </div>
    <dialog class="install-help" aria-labelledby="install-title">
      <h2 id="install-title">Instalar na tela de início</h2>
      <ol>
        <li>Toque em Compartilhar no navegador. Ele pode estar dentro do menu “…”.</li>
        <li>Escolha “Adicionar à Tela de Início”.</li>
      </ol>
      <p>O aplicativo pode começar sem as partidas que você guardou aqui.</p>
      <button type="button" data-on:click="@closeHelp()">Entendi</button>
    </dialog>
  `,
})
