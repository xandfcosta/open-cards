import './share-match.css'
import { drawArtwork } from '../components/artwork'
import { untracked } from '../components/card-table'
import { menuIcon } from '../components/menu-icon'
import { drawSuit } from '../components/table-card'
import type { PastMatch } from '../match-archive'
import { rocket } from '../vendor/datastar-rocket.js'
import { matchImage, type PosterLook } from './match-image'
import { openPast } from './open-past'
import { packMatch } from './shared-match'
import { GAME_NAMES } from './view'

const SUITS = ['clubs', 'spades', 'diamonds', 'hearts']

const lookOf = (host: HTMLElement, game: string): PosterLook => {
  const colors = getComputedStyle(host)
  const pieces = host.querySelector<HTMLElement>('.pieces')
  const figure = pieces?.querySelector<SVGSVGElement>('.figure svg')
  if (!pieces || !figure) throw new Error('A partida não tem figura')
  return {
    game: GAME_NAMES[game] ?? '',
    fire: colors.getPropertyValue('--fire').trim(),
    ink: colors.getPropertyValue('--ink').trim(),
    bone: colors.getPropertyValue('--bone').trim(),
    light: getComputedStyle(pieces).color,
    figure,
    suits: new Map(
      SUITS.map((suit) => [
        suit,
        pieces.querySelector(`[data-suit="${suit}"] path`)?.getAttribute('d') ?? '',
      ]),
    ),
  }
}

/** Nem todo navegador manda arquivo para outro aplicativo. */
const canSend = (file: File): boolean => navigator.canShare?.({ files: [file] }) === true

/** Antes do fim não há partida, e o atributo chega vazio. */
const sharedMatch = ({ match }: { readonly match: unknown }): PastMatch | null =>
  match && typeof match === 'object' && 'game' in match ? (match as PastMatch) : null

/**
 * Botão que transforma uma partida encerrada numa imagem e a manda. Sem `match`, espera desativado.
 * Com `alone` não há botão: a janela abre assim que o elemento entra na página.
 */
rocket('share-match', {
  mode: 'light',
  props: ({ json, bool }) => ({ match: json, alone: bool }),
  setup: ({ $$, props, action, cleanup, host, observeProps }) => {
    let file: File | null = null
    $$.image = ''
    $$.sendable = false
    $$.failed = ''

    const sheet = () => host.querySelector<HTMLDialogElement>('dialog')

    const make = async (shared: PastMatch) => {
      const image = await matchImage(
        openPast(shared),
        packMatch(shared),
        lookOf(host, shared.game),
      )
      // A mesa começou outra partida enquanto esta virava imagem.
      if (props.match !== shared) return
      file = new File([image], `open-cards-${shared.game}.png`, { type: image.type })
      $$.sendable = canSend(file)
      $$.image = URL.createObjectURL(file)
    }

    const forget = () => {
      URL.revokeObjectURL($$.image)
      file = null
      $$.image = ''
    }
    // Jogaram outra partida nesta mesma tela.
    observeProps(untracked(forget), 'match')

    action('open', async () => {
      const match = sharedMatch(props)
      if (!match) return
      sheet()?.showModal()
      if (file) return
      $$.failed = ''
      try {
        await make(match)
      } catch (error) {
        console.error('Falha ao fazer a imagem da partida', error)
        $$.failed = 'Não deu para fazer a imagem desta partida. Feche e tente de novo.'
      }
    })
    action('close', () => sheet()?.close())
    action('send', async () => {
      if (!file) return
      $$.failed = ''
      try {
        await navigator.share({ files: [file] })
        sheet()?.close()
      } catch (error) {
        // A pessoa desistiu de mandar.
        if (error instanceof DOMException && error.name === 'AbortError') return
        console.error('Falha ao mandar a imagem da partida', error)
        $$.failed =
          'O navegador não deixou enviar. Baixe a imagem e mande pelo aplicativo.'
      }
    })
    cleanup(forget)
  },
  onFirstRender: ({ host, props }) => {
    if (props.alone) host.querySelector('button')?.click()
  },
  render: ({ html, props }) => {
    const match = sharedMatch(props)
    const past = match && openPast(match)
    return html`
      <button type="button" class="quiet" title="Compartilhar" hidden="${props.alone}" disabled="${!match}" data-on:click="@open()">
        ${menuIcon(html, 'share')}<span>Compartilhar</span>
      </button>
      ${
        past
          ? html`<div class="pieces" hidden style="${`color: ${past.cover.light}`}">
              <div class="figure">${drawArtwork(html, past.cover.art)}</div>
              ${SUITS.map((suit) => html`<div data-suit="${suit}">${drawSuit(html, suit)}</div>`)}
            </div>`
          : ''
      }
      <dialog class="menu share-sheet" aria-label="Compartilhar a partida">
        <div class="preview">
          <p role="status" data-attr:hidden="$$image || $$failed">Fazendo a imagem…</p>
          <img alt="Cartaz da partida, com um código no canto" data-attr:hidden="!$$image" data-attr:src="$$image || null" />
        </div>
        <div class="about">
          <p>A partida inteira vai nesta imagem. Quem receber abre o Open Cards, toca em “Carregar partida” e revê cada jogada. Nenhum nome vai junto.</p>
          <p role="alert" data-attr:hidden="!$$failed" data-text="$$failed"></p>
          <button
            type="button"
            class="primary"
            data-attr:hidden="$$image && !$$sendable"
            data-attr:disabled="!$$image"
            data-on:click="@send()"
          >Enviar</button>
          <a
            class="button-link"
            download="${`open-cards-${match?.game}.png`}"
            data-class:quiet="$$sendable"
            data-class:primary="!$$sendable"
            data-attr:hidden="!$$image"
            data-attr:href="$$image || null"
          >Baixar a imagem</a>
          <button type="button" class="quiet" data-on:click="@close()">Voltar</button>
        </div>
      </dialog>
    `
  },
})

/**
 * Compartilha uma partida fora da tela de um jogo. A janela traz as cores do jogo com ela, e sai da
 * página quando fecha.
 */
export const openShareSheet = (match: PastMatch): void => {
  const scene = document.createElement('div')
  scene.className = `${match.game} game-screen`
  const share = document.createElement('share-match')
  share.setAttribute('alone', '')
  share.setAttribute('match', JSON.stringify(match))
  scene.append(share)
  // `close` não sobe pela página, mas desce por ela.
  scene.addEventListener('close', () => scene.remove(), { capture: true })
  document.body.append(scene)
}
