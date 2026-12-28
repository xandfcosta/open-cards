import '../components/card-pile'
import '../components/card-tip'
import '../components/life-bar'
import '../components/table-card'
import '../components/turn-marks'
import './dungeon-table.css'
import type { CardTipElement } from '../components/card-tip'
import { findPart, listIcon, pauseIcon } from '../components/game-screen'
import type { LifeBarElement } from '../components/life-bar'
import { setupCardHelp } from '../effects/card-help'
import { setupDrag } from '../effects/drag'
import { playSound, unlockSoundOnGesture } from '../effects/sound'
import { startSparks } from '../effects/sparks'
import { rocket } from '../vendor/datastar-rocket.js'
import { BACK } from './art'
import { explainCard } from './card-help'
import { CARDS_PER_TURN, MAX_HEALTH, ROOM_SIZE } from './engine'
import { heartbeat } from './sounds'
import { createStage, type Piece } from './stage'
import type { Choice, DropArea, GameView } from './view'

/** Com esta vida ou menos, o coração bate. */
const WEAK_HEALTH = 5
const HEARTBEAT_MS = 1100
/** Abaixo desta vida a luz da sala começa a faltar. */
const FULL_LIGHT_HEALTH = 12

/** Antes da primeira view, a propriedade é um objeto vazio. */
const isView = (view: Partial<GameView>): view is GameView => view.match !== undefined

/**
 * A mesa do Scoundrel em tela cheia, para quem joga e para quem assiste. Desenha a `view` que
 * recebe e avisa por eventos: `take`, `avoid`, `menu` e `over`, quando a última jogada já foi
 * vista. Sem `playable`, nenhuma carta responde.
 */
rocket('dungeon-table', {
  mode: 'light',
  props: ({ json, bool }) => ({ view: json, playable: bool, paused: bool }),
  // As cartas são postas pela mesa, e redesenhar o componente as apagaria.
  renderOnPropChange: false,
  setup: ({ $$ }) => {
    $$.dungeon_count = 0
    $$.discard_count = 0
    $$.faced = 0
    $$.hint = ''
    $$.reach = ''
    $$.message = ''
    $$.can_avoid = false
    $$.weak = false
    $$.darkness = 0
  },
  onFirstRender: ({ $$, host, props, observeProps, emit, action, cleanup }) => {
    const cards = findPart(host, '.cards')
    const effects = findPart(host, '.effects')
    const lifeBar = findPart<LifeBarElement>(host, 'life-bar')
    const weaponArea = findPart(host, '.weapon-area')
    const discardArea = findPart(host, '.discard-pile')
    const sparks = startSparks(findPart<HTMLCanvasElement>(host, 'canvas'))
    const stage = createStage({
      board: findPart(host, '.board'),
      cards,
      effects,
      slots: [...host.querySelectorAll<HTMLElement>('.room > div')],
      dungeon: findPart(host, '.dungeon-pile .stack'),
      discard: findPart(host, '.discard-pile .stack'),
      holder: findPart(host, '.holder'),
      holderLimit: findPart(host, '.exit'),
      lifeBar,
      sparks,
      onOver: () => emit('over'),
    })

    const { mat } = stage
    let shown: GameView | null = null
    const help = setupCardHelp({
      mat,
      host,
      tip: findPart<CardTipElement>(host, 'card-tip'),
      explain: (card) => shown && explainCard(card, shown),
    })

    const take = ({ card }: Piece, { fight }: Choice) =>
      emit('take', { cardId: card.id, fight })

    /** A barra de vida é baixa demais para um dedo acertar. */
    const areas: Readonly<Record<DropArea, { el: HTMLElement; extra: number }>> = {
      weapon: { el: weaponArea, extra: 4 },
      health: { el: lifeBar, extra: 26 },
      discard: { el: discardArea, extra: 4 },
    }

    const targetFor = (choice: Choice) => {
      const { el, extra } = areas[choice.drop]
      const area = el.getBoundingClientRect()
      return {
        choice,
        label: `${choice.label} ${choice.shortEffect}`.trim(),
        box: new DOMRect(
          area.x - 4,
          area.y - extra,
          area.width + 8,
          area.height + extra + 4,
        ),
      }
    }

    const drag = setupDrag({
      mat,
      cards,
      effects,
      targetsFor: (piece) => stage.choicesOf(piece).map(targetFor),
      onHover: (target) => stage.preview(target?.choice ?? null),
      onDrop: (piece, { choice }) => {
        take(piece, choice)
        return true
      },
    })

    const choiceIn = (piece: Piece | null, id: string | null): Choice | null =>
      (piece && stage.choicesOf(piece).find(({ fight }) => fight === id)) ?? null

    const choiceAt = (target: EventTarget | null): Choice | null => {
      const button = target instanceof Element ? target.closest('[data-choice]') : null
      return choiceIn(mat.pieceAt(target), button?.getAttribute('data-choice') ?? null)
    }

    cards.addEventListener('choose', (event) => {
      const piece = mat.pieceAt(event.target)
      const choice = choiceIn(piece, (event as CustomEvent<{ id: string }>).detail.id)
      if (piece && choice && mat.isReady(piece) && !drag.justDragged())
        take(piece, choice)
    })
    for (const type of ['pointerover', 'focusin'])
      cards.addEventListener(type, ({ target }) => {
        if (!drag.isDragging()) stage.preview(choiceAt(target))
      })
    for (const type of ['pointerout', 'focusout'])
      cards.addEventListener(type, () => {
        if (!drag.isDragging()) stage.preview(null)
      })

    // Nomes diferentes dos eventos: um `@avoid` ouvido neste elemento chamaria a ação dele mesmo.
    action('requestAvoid', () => {
      if (stage.isSettled()) emit('avoid')
    })
    action('requestMenu', () => emit('menu'))

    const show = () => {
      const view = props.view as Partial<GameView>
      if (!isView(view)) return
      shown = view
      help.hide()
      $$.dungeon_count = view.dungeonCount
      $$.discard_count = view.discardCount
      $$.faced = view.facedThisTurn
      $$.hint = view.turnHint
      $$.reach = view.weaponReach
      $$.message = view.message
      $$.can_avoid = props.playable && view.canAvoid
      $$.weak = view.status === 'playing' && view.health <= WEAK_HEALTH
      $$.darkness = 1 - Math.min(1, view.health / FULL_LIGHT_HEALTH)
      stage.show(
        props.playable
          ? view
          : { ...view, room: view.room.map((slot) => ({ ...slot, choices: [] })) },
      )
    }
    observeProps(show, 'view')
    observeProps(
      () => (props.paused ? mat.timeline.pause() : mat.timeline.resume()),
      'paused',
    )
    show()

    const beating = setInterval(() => {
      if ($$.weak && !props.paused && !document.hidden) playSound(heartbeat)
    }, HEARTBEAT_MS)
    const resizing = new ResizeObserver(() => stage.measure())
    resizing.observe(host)
    const lockSound = unlockSoundOnGesture()
    cleanup(() => {
      clearInterval(beating)
      resizing.disconnect()
      lockSound()
      drag.stop()
      help.stop()
      mat.clear()
      sparks.stop()
    })
  },
  render: ({ html, props: { playable } }) => html`
    <div class="darkness" aria-hidden="true" data-style:opacity="$$darkness"></div>
    <div class="board" data-class:weak="$$weak">
      <card-pile class="dungeon-pile" label="cartas na masmorra" back="${BACK}" data-attr:count="$$dungeon_count"></card-pile>
      <div class="turn">
        <button type="button" class="menu-button" aria-label="${playable ? 'Pausar' : 'Ver o histórico'}" data-on:click="@requestMenu()">
          ${playable ? pauseIcon(html) : listIcon(html)}
        </button>
        <p data-text="$$hint"></p>
        <turn-marks total="${CARDS_PER_TURN}" aria-hidden="true" data-attr:done="$$faced"></turn-marks>
      </div>
      <card-pile class="discard-pile" label="cartas no descarte" data-attr:count="$$discard_count"></card-pile>
      <section class="room" aria-label="Sala">${Array.from({ length: ROOM_SIZE }, () => html`<div></div>`)}</section>
      <section class="weapon-area" aria-label="Sua arma">
        <div class="holder"></div>
        <p data-text="$$reach"></p>
      </section>
      <div class="exit">
        ${
          playable &&
          html`<button type="button" data-attr:disabled="!$$can_avoid" data-on:click="@requestAvoid()">
            <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 28V11C6 6 10 3 14 3s8 3 8 8v5M3 28h12M17 22h12M24.5 17.5 29 22l-4.5 4.5" /></svg>
            Evitar sala
          </button>`
        }
      </div>
      <life-bar role="group" aria-label="Vida" max="${MAX_HEALTH}"></life-bar>
    </div>
    <div class="cards"></div>
    <div class="danger" aria-hidden="true" data-class:weak="$$weak"></div>
    <canvas aria-hidden="true"></canvas>
    <div class="effects" aria-hidden="true"></div>
    <card-tip id="card-tip" role="tooltip"></card-tip>
    <p class="sr-only" role="status" data-text="$$message"></p>
  `,
})
