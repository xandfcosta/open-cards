import type { CardMat, Piece, Spot } from '../components/card-mat'
import { playSound } from './sound'
import * as sounds from './table-sounds'

/** Um lugar em que a carta pode ser solta. */
export interface DropTarget {
  readonly box: DOMRect
  readonly label: string
}

export interface DragSetup<Card, Target extends DropTarget> {
  readonly mat: CardMat<Card>
  readonly cards: HTMLElement
  /** Onde se desenham os alvos. */
  readonly effects: HTMLElement
  targetsFor(piece: Piece<Card>): readonly Target[]
  onPick?(piece: Piece<Card>): void
  onHover?(target: Target | null): void
  /** Devolve se a jogada vale. Se não valer, a carta volta para o lugar. */
  onDrop(piece: Piece<Card>, target: Target): boolean
}

export interface Dragging {
  /** O gesto que acabou de terminar foi um arraste, então o clique que vem dele não vale. */
  justDragged(): boolean
  isDragging(): boolean
  stop(): void
}

interface Shown<Target> {
  readonly target: Target
  readonly el: HTMLElement
}

interface Held<Card, Target> {
  readonly piece: Piece<Card>
  readonly pointer: number
  readonly startX: number
  readonly startY: number
  readonly from: Spot
  /** Vazio enquanto pode ser só um toque. */
  targets: readonly Shown<Target>[]
  over: Shown<Target> | null
}

/** Menos que isso é um toque com a mão tremendo. */
export const DRAG_DISTANCE = 9
/** Folga em volta do alvo, para o dedo não precisar de pontaria. */
const REACH = 24
const HELD_SCALE = 0.8
const MAX_TILT = 12

const contains = ({ left, right, top, bottom }: DOMRect, x: number, y: number): boolean =>
  x > left - REACH && x < right + REACH && y > top - REACH && y < bottom + REACH

/** Arrastar uma carta até um alvo faz o mesmo que tocar nela e escolher. */
export const setupDrag = <Card, Target extends DropTarget>({
  mat,
  cards,
  effects,
  targetsFor,
  onPick,
  onHover,
  onDrop,
}: DragSetup<Card, Target>): Dragging => {
  type Holding = Held<Card, Target>
  const listening = new AbortController()
  const { signal } = listening
  let held: Holding | null = null
  let dragged = false

  const showTarget = (target: Target): Shown<Target> => {
    const { box, label } = target
    const el = document.createElement('div')
    el.className = 'drop-target'
    el.textContent = label
    el.style.left = `${box.x}px`
    el.style.top = `${box.y}px`
    el.style.width = `${box.width}px`
    el.style.height = `${box.height}px`
    effects.append(el)
    return { target, el }
  }

  const hover = (now: Holding, target: Shown<Target> | null) => {
    if (now.over === target) return
    now.over?.el.classList.remove('over')
    target?.el.classList.add('over')
    now.over = target
    onHover?.(target?.target ?? null)
    if (target) navigator.vibrate?.(8)
  }

  const spotUnder = (
    { from, startX, startY }: Holding,
    event: PointerEvent,
    turn = 0,
  ): Spot => ({
    x: from.x + event.clientX - startX,
    y: from.y + event.clientY - startY,
    scale: HELD_SCALE,
    turn,
  })

  const pickUp = (now: Holding) => {
    dragged = true
    playSound(sounds.pickUp)
    now.piece.el.classList.add('held')
    mat.raise(now.piece)
    now.targets = targetsFor(now.piece).map(showTarget)
    onPick?.(now.piece)
  }

  const onDown = (event: PointerEvent) => {
    dragged = false
    const piece = mat.pieceAt(event.target)
    if (!piece || !mat.isReady(piece) || !event.isPrimary || event.button !== 0) return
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
    mat.place(held.piece, spotUnder(held, event, tilt))
    hover(
      held,
      held.targets.find(({ target }) =>
        contains(target.box, event.clientX, event.clientY),
      ) ?? null,
    )
  }

  const onUp = (event: PointerEvent) => {
    if (held?.pointer !== event.pointerId) return
    const { piece, targets, over } = held
    held = null
    if (targets.length === 0) return
    // O clique do arraste vem logo em seguida; depois dele, uma tecla já é outra escolha.
    setTimeout(() => {
      dragged = false
    })
    for (const { el } of targets) el.remove()
    onHover?.(null)
    // A posição solta precisa valer antes de a carta voltar a ser animada.
    void piece.el.offsetWidth
    piece.el.classList.remove('held')
    if (event.type === 'pointerup' && over && onDrop(piece, over.target)) return
    mat.place(piece, piece.goal())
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
