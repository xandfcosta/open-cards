import { playSound } from '../effects/sound'
import * as sounds from './sounds'
import type { Piece, Spot, Stage } from './stage'
import type { Choice, DropArea } from './view'

export interface DragSetup {
  readonly stage: Stage
  readonly cards: HTMLElement
  /** Onde se desenham os alvos. */
  readonly effects: HTMLElement
  readonly areas: Readonly<Record<DropArea, HTMLElement>>
  onDrop(piece: Piece, choice: Choice): void
}

export interface Dragging {
  /** O gesto que acabou de terminar foi um arraste, então o clique que vem dele não vale. */
  justDragged(): boolean
  isDragging(): boolean
  stop(): void
}

interface Target {
  readonly choice: Choice
  readonly el: HTMLElement
  readonly box: DOMRect
}

interface Held {
  readonly piece: Piece
  readonly pointer: number
  readonly startX: number
  readonly startY: number
  readonly from: Spot
  /** Vazio enquanto pode ser só um toque. */
  targets: readonly Target[]
  over: Target | null
}

/** Menos que isso é um toque com a mão tremendo. */
const DRAG_DISTANCE = 9
/** Folga em volta do alvo, para o dedo não precisar de pontaria. */
const REACH = 24
const HELD_SCALE = 0.8
const MAX_TILT = 12

const contains = ({ left, right, top, bottom }: DOMRect, x: number, y: number): boolean =>
  x > left - REACH && x < right + REACH && y > top - REACH && y < bottom + REACH

/** Arrastar a carta até a arma, a vida ou o descarte escolhe o que fazer com ela. */
export const setupDrag = ({
  stage,
  cards,
  effects,
  areas,
  onDrop,
}: DragSetup): Dragging => {
  const listening = new AbortController()
  const { signal } = listening
  let held: Held | null = null
  let dragged = false

  const showTarget = (choice: Choice): Target => {
    const area = areas[choice.drop].getBoundingClientRect()
    // A barra de vida é baixa demais para um dedo acertar.
    const extra = choice.drop === 'health' ? 26 : 4
    const box = new DOMRect(
      area.x - 4,
      area.y - extra,
      area.width + 8,
      area.height + extra + 4,
    )
    const el = document.createElement('div')
    el.className = 'drop-target'
    el.textContent = `${choice.label} ${choice.shortEffect}`.trim()
    el.style.left = `${box.x}px`
    el.style.top = `${box.y}px`
    el.style.width = `${box.width}px`
    el.style.height = `${box.height}px`
    effects.append(el)
    return { choice, el, box }
  }

  const hover = (now: Held, target: Target | null) => {
    if (now.over === target) return
    now.over?.el.classList.remove('over')
    target?.el.classList.add('over')
    now.over = target
    stage.preview(target?.choice ?? null)
    if (target) navigator.vibrate?.(8)
  }

  const spotUnder = (
    { from, startX, startY }: Held,
    event: PointerEvent,
    turn = 0,
  ): Spot => ({
    x: from.x + event.clientX - startX,
    y: from.y + event.clientY - startY,
    scale: HELD_SCALE,
    turn,
  })

  const pickUp = (now: Held) => {
    dragged = true
    playSound(sounds.pickUp)
    now.piece.el.classList.add('held')
    stage.raise(now.piece)
    now.targets = now.piece.choices.map(showTarget)
  }

  const onDown = (event: PointerEvent) => {
    dragged = false
    const piece = stage.pieceAt(event.target)
    if (!piece || !stage.isReady(piece) || !event.isPrimary || event.button !== 0) return
    held = {
      piece,
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      from: piece.spot,
      targets: [],
      over: null,
    }
  }

  const onMove = (event: PointerEvent) => {
    if (held?.pointer !== event.pointerId) return
    if (held.targets.length === 0) {
      const distance = Math.hypot(
        event.clientX - held.startX,
        event.clientY - held.startY,
      )
      if (distance < DRAG_DISTANCE) return
      pickUp(held)
    }
    const tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, event.movementX * 0.8))
    stage.place(held.piece, spotUnder(held, event, tilt))
    hover(
      held,
      held.targets.find(({ box }) => contains(box, event.clientX, event.clientY)) ?? null,
    )
  }

  const onUp = (event: PointerEvent) => {
    if (held?.pointer !== event.pointerId) return
    const { piece, targets, over, from } = held
    held = null
    if (targets.length === 0) return
    // O clique do arraste vem logo em seguida; depois dele, uma tecla já é outra escolha.
    setTimeout(() => {
      dragged = false
    })
    for (const { el } of targets) el.remove()
    stage.preview(null)
    // A posição solta precisa valer antes de a carta voltar a ser animada.
    void piece.el.offsetWidth
    piece.el.classList.remove('held')
    if (event.type === 'pointerup' && over) {
      onDrop(piece, over.choice)
      return
    }
    stage.place(piece, from)
    playSound(sounds.card)
  }

  cards.addEventListener('pointerdown', onDown, { signal })
  addEventListener('pointermove', onMove, { signal })
  addEventListener('pointerup', onUp, { signal })
  addEventListener('pointercancel', onUp, { signal })
  return {
    justDragged: () => dragged,
    isDragging: () => (held?.targets.length ?? 0) > 0,
    stop: () => listening.abort(),
  }
}
