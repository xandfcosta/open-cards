import '../components/card-pile'
import '../components/card-tip'
import '../components/duel-plate'
import '../components/table-card'
import './castle-table.css'
import type { CardTipElement } from '../components/card-tip'
import type { DuelPlateElement } from '../components/duel-plate'
import { findPart, pauseIcon } from '../components/game-screen'
import { setupCardHelp } from '../effects/card-help'
import { setupDrag } from '../effects/drag'
import { unlockSoundOnGesture } from '../effects/sound'
import { startSparks } from '../effects/sparks'
import { rocket, startPeeking, stopPeeking } from '../vendor/datastar-rocket.js'
import { BACK } from './art'
import { explainCard } from './card-help'
import { createCastleStage } from './stage'
import type { PlayerView } from './table-view'
import type { GameView } from './view'

/** Antes da primeira view, a propriedade é um objeto vazio. */
const isView = (view: Partial<GameView>): view is GameView => view.match !== undefined

/**
 * As propriedades chegam dentro do efeito de quem desenha a mesa. O que ela lê ao se atualizar não
 * pode virar dependência desse efeito, ou ele se repetiria sem fim.
 */
const untracked = (update: () => void) => () => {
  startPeeking()
  try {
    update()
  } finally {
    stopPeeking()
  }
}

/**
 * A mesa do Regicide em tela cheia, no solo e entre amigos. Desenha a `view` de um jogador e avisa
 * por eventos: `toggle` e `confirm` para as cartas, `aside` para o segundo botão (o Coringa no
 * solo, passar a vez na mesa), `next` para quem joga em seguida, `menu`, e `over` quando a última
 * jogada já foi vista. `screen` diz que parte aparece: a mesa inteira, só o que é de todos (`tv`)
 * ou só a mão e as ações (`pad`).
 */
rocket('castle-table', {
  mode: 'light',
  renderOnPropChange: false,
  props: ({ json, bool, string, oneOf }) => ({
    view: json,
    players: json,
    notice: string,
    solo: bool,
    paused: bool,
    screen: oneOf('whole', 'tv', 'pad'),
  }),
  setup: ({ $$ }) => {
    $$.castle = []
    $$.players = []
    $$.tavern_count = 0
    $$.discard_count = 0
    $$.text = ''
    $$.cue = ''
    $$.message = ''
    $$.immunity = ''
    $$.confirm_label = 'Atacar'
    $$.can_confirm = false
    $$.can_step_aside = false
    $$.jesters = 0
    $$.choosing_next = false
    $$.suffering = false
  },
  onFirstRender: ({ $$, host, props, observeProps, emit, action, cleanup }) => {
    const cards = findPart(host, '.cards')
    const effects = findPart(host, '.effects')
    const throne = findPart(host, '.throne')
    const plate = findPart<DuelPlateElement>(host, 'duel-plate')
    const sparks = startSparks(findPart<HTMLCanvasElement>(host, 'canvas'))
    let shown: GameView | null = null

    const stage = createCastleStage({
      board: findPart(host, '.board'),
      cards,
      effects,
      throne,
      gate: findPart(host, '.castle'),
      tavern: findPart(host, '.tavern-pile .stack'),
      discard: findPart(host, '.discard-pile .stack'),
      played: findPart(host, '.played'),
      playedCard: findPart(host, '.played i'),
      hand: findPart(host, '.hand'),
      cue: findPart(host, '.cue'),
      plate,
      sparks,
      isSpread: () => props.screen === 'pad',
      chairOf: (player) => host.querySelector(`[data-seat="${player}"]`),
      onOver: () => emit('over'),
    })
    const { mat } = stage
    const help = setupCardHelp({
      mat,
      host,
      tip: findPart<CardTipElement>(host, 'card-tip'),
      explain: (card) => shown && explainCard(card, shown, props.solo),
    })

    const toggle = (cardId: string) => emit('toggle', { cardId })

    /** Sem o inimigo na tela, a carta é jogada para cima, na direção da TV. */
    const overHand = () =>
      new DOMRect(0, 0, host.clientWidth, plate.getBoundingClientRect().bottom)

    const drag = setupDrag({
      mat,
      cards,
      effects,
      targetsFor: () => [
        {
          box: props.screen === 'pad' ? overHand() : throne.getBoundingClientRect(),
          label: shown?.suffering ? 'Descartar' : 'Atacar',
        },
      ],
      onPick: ({ card }) => {
        if (!shown?.hand.some(({ id, selected }) => id === card.id && selected))
          toggle(card.id)
      },
      onDrop: () => {
        if (!shown?.canConfirm) return false
        emit('confirm')
        return true
      },
    })

    cards.addEventListener('choose', (event) => {
      const piece = mat.pieceAt(event.target)
      if (piece && mat.isReady(piece) && !drag.justDragged()) toggle(piece.card.id)
    })

    // Nomes diferentes dos eventos: um `@confirm` ouvido neste elemento chamaria a ação dele mesmo.
    action('requestConfirm', () => emit('confirm'))
    action('requestAside', () => emit('aside'))
    action('requestMenu', () => emit('menu'))
    action('requestNext', (_context, player: number) => emit('next', { player }))

    const seat = () => {
      const players = props.players as unknown
      $$.players = Array.isArray(players) ? (players as PlayerView[]) : []
    }

    const write = () => {
      $$.text = props.notice || shown?.preview || shown?.hint || ''
    }

    const show = () => {
      const view = props.view as Partial<GameView>
      if (!isView(view)) return
      const samePlay = shown?.match === view.match && shown.step === view.step
      shown = view
      $$.castle = view.castle
      $$.tavern_count = view.tavernCount
      $$.discard_count = view.discardCount
      $$.cue = view.cue
      $$.message = view.message
      $$.immunity = view.enemy.immunity
      $$.confirm_label = view.confirmLabel
      $$.can_confirm = view.canConfirm
      $$.can_step_aside = props.solo ? view.canFlipJester : view.canYield
      $$.jesters = view.jesters
      $$.choosing_next = view.choosingNext
      $$.suffering = view.suffering
      write()
      stage.show(view)
      if (samePlay) help.refresh()
      else help.hide()
    }

    observeProps(untracked(seat), 'players')
    observeProps(untracked(write), 'notice')
    observeProps(untracked(show), 'view')
    observeProps(
      () => (props.paused ? mat.timeline.pause() : mat.timeline.resume()),
      'paused',
    )
    seat()
    show()

    const resizing = new ResizeObserver(() => stage.measure())
    resizing.observe(host)
    // A fileira de jogadores muda o tamanho do trono sem mudar o da mesa.
    resizing.observe(throne)
    const lockSound = unlockSoundOnGesture()
    cleanup(() => {
      resizing.disconnect()
      lockSound()
      drag.stop()
      help.stop()
      mat.clear()
      sparks.stop()
    })
  },
  render: ({ html, props: { solo } }) => html`
    <div class="board">
      <ol class="castle" aria-label="Nobres do castelo">
        <template data-for="mark in $$castle">
          <li data-attr:data-progress="mark.progress" data-text="mark.rank"></li>
        </template>
      </ol>
      <button type="button" class="menu-button" aria-label="Pausa" data-on:click="@requestMenu()">${pauseIcon(html)}</button>
      <div class="players" role="group" aria-label="Jogadores" data-show="$$players.length > 0">
        <template data-for="player in $$players">
          <button
            type="button"
            data-attr:data-seat="player.seat"
            data-class:current="player.current"
            data-attr:aria-current="player.current ? 'true' : 'false'"
            data-class:choosing="$$choosing_next"
            data-attr:disabled="!$$choosing_next"
            data-on:click="@requestNext(player.seat)"
          >
            <strong>
              <i class="link" role="img" data-attr:data-link="player.link" data-attr:aria-label="player.linkText"></i>
              <b data-text="player.name"></b>
            </strong>
            <span class="note" data-text="$$choosing_next ? 'Escolher' : player.note"></span>
            <span class="count" data-text="player.cards"></span>
          </button>
        </template>
      </div>
      <card-pile class="tavern-pile" label="cartas na taverna" back="${BACK}" data-attr:count="$$tavern_count"></card-pile>
      <div class="throne"></div>
      <card-pile class="discard-pile" label="cartas no descarte" back="${BACK}" data-attr:count="$$discard_count"></card-pile>
      <duel-plate data-attr:threatening="$$suffering"></duel-plate>
      <div class="played" aria-hidden="true"><i></i></div>
      <div class="words">
        <p class="hint" role="status" data-text="$$text"></p>
        <p class="immunity" data-text="$$immunity"></p>
        <p class="message" data-text="$$message"></p>
        <p class="cue" role="status" data-class:threat="$$suffering" data-text="$$cue"></p>
      </div>
      <div class="hand"></div>
      <div class="orders">
        <button
          type="button"
          class="primary"
          data-attr:disabled="!$$can_confirm"
          data-on:click="@requestConfirm()"
          data-text="$$confirm_label"
        ></button>
        <button
          type="button"
          class="quiet"
          data-attr:disabled="!$$can_step_aside"
          data-on:click="@requestAside()"
          data-text="${solo ? "'Trocar a mão (' + $$jesters + ')'" : "'Passar a vez'"}"
        ></button>
      </div>
    </div>
    <div class="cards"></div>
    <div class="danger" aria-hidden="true" data-class:weak="$$suffering"></div>
    <canvas aria-hidden="true"></canvas>
    <div class="effects" aria-hidden="true"></div>
    <card-tip id="card-tip" role="tooltip"></card-tip>
  `,
})
