import './card-mat.css'
import { calm } from '../effects/calm'
import type { Point } from '../effects/sparks'
import { createTimeline, type Timeline } from '../effects/timeline'
import type { TableCardElement } from './table-card'
import type { Box } from './tip-place'

export interface Spot {
  readonly x: number
  readonly y: number
  readonly scale: number
  readonly turn: number
}

/** O que a carta mostra. Cada jogo diz isso das próprias cartas. */
export interface CardFace {
  readonly suit: string
  readonly rank: string
  readonly art: string
  readonly back: string
  readonly light: string
  readonly name: string
}

/** Uma carta na mesa é sempre o mesmo elemento: ele anda de um lugar a outro. */
export interface Piece<Card> {
  readonly card: Card
  readonly el: TableCardElement
  spot: Spot
  /** Onde a carta deve estar. É refeito quando a janela muda de tamanho. */
  goal: () => Spot
  /** Antes disso, um toque era para a carta que estava no lugar desta. */
  readyAt: number
  giveUpWaiting: () => void
}

export interface MatParts<Card> {
  /** O que treme com um golpe, além das cartas. */
  readonly board: HTMLElement
  readonly cards: HTMLElement
  readonly effects: HTMLElement
  faceOf(card: Card): CardFace
}

export type PopKind = 'loss' | 'gain' | 'nothing'

export interface CardMat<Card> {
  readonly timeline: Timeline
  readonly pieces: ReadonlyMap<string, Piece<Card>>
  /** A duração pedida, ou zero para quem prefere menos movimento. */
  pace(ms: number): number
  /** Mede os lugares com a mesa parada. A carta terá o tamanho que couber em `slot`. */
  measure(places: readonly HTMLElement[], slot: HTMLElement): void
  /** Leva cada carta ao lugar certo na hora, sem viagem. */
  settle(): void
  boxOf(place: HTMLElement): DOMRect
  /** O lugar de uma carta com o centro neste ponto. */
  at(center: Point, scale?: number, turn?: number): Spot
  over(
    place: HTMLElement,
    options?: { scale?: number; turn?: number; shift?: number },
  ): Spot
  /** A escala que faz a carta ter a altura do lugar. */
  fitting(place: HTMLElement): number
  cardHeight(): number
  centerOf(piece: Piece<Card>): Point
  /** A área da carta na tela, sem contar o giro. */
  frameOf(piece: Piece<Card>): Box
  /** A carta de cima neste ponto, responda ela a toque ou não. */
  pieceUnder(point: Point): Piece<Card> | null
  place(piece: Piece<Card>, spot: Spot): void
  raise(piece: Piece<Card>): void
  /** Leva a carta a um lugar. Um destino novo vale no lugar do que ainda estava esperando. */
  move(piece: Piece<Card>, goal: () => Spot, delay?: number, onLeave?: () => void): void
  create(card: Card, goal: () => Spot, faceDown?: boolean): Piece<Card>
  /** Solta as cartas recém-criadas para que o próximo lugar delas seja animado. */
  release(created: readonly Piece<Card>[]): void
  remove(piece: Piece<Card>): void
  /** Carta que não se joga recebe o foco inteira; na que se joga, quem recebe é o botão dela. */
  setPlayable(piece: Piece<Card>, playable: boolean): void
  isPlayable(piece: Piece<Card>): boolean
  pieceAt(target: EventTarget | null): Piece<Card> | null
  isReady(piece: Piece<Card>): boolean
  flash(className: string, frames: Keyframe[], duration: number): void
  popNumber(text: string, at: Point, kind: PopKind): void
  /** `force` vai de 0 a 1. */
  shake(force: number): void
  /** Avanço e volta da carta, por cima do lugar em que ela está. */
  lunge(piece: Piece<Card>, target: Point, scale: number, duration: number): void
  clear(): void
}

const CARD_RATIO = 5 / 7
const POP_MARGIN = 70

export const centerOfBox = ({ x, y, width, height }: DOMRect): Point => ({
  x: x + width / 2,
  y: y + height / 2,
})

/** As cartas de qualquer jogo em cima da mesa: lugares, viagens e o impacto dos golpes. */
export const createCardMat = <Card extends { readonly id: string }>({
  board,
  cards,
  effects,
  faceOf,
}: MatParts<Card>): CardMat<Card> => {
  const timeline = createTimeline()
  const pieces = new Map<string, Piece<Card>>()
  const boxes = new Map<HTMLElement, DOMRect>()
  let size = { width: 1, height: 1 }
  let layer = 100

  const pace = (ms: number): number => (calm.matches ? 0 : ms)
  const boxOf = (place: HTMLElement): DOMRect => boxes.get(place) ?? new DOMRect()

  // Em pixels inteiros, para a borda e o texto da carta parada ficarem nítidos.
  const at = ({ x, y }: Point, scale = 1, turn = 0): Spot => ({
    x: Math.round(x - size.width / 2),
    y: Math.round(y - size.height / 2),
    scale,
    turn,
  })

  const place = (piece: Piece<Card>, spot: Spot) => {
    piece.spot = spot
    const { style } = piece.el
    style.setProperty('--x', `${spot.x}px`)
    style.setProperty('--y', `${spot.y}px`)
    style.setProperty('--scale', String(spot.scale))
    style.setProperty('--turn', `${spot.turn}deg`)
  }

  const raise = (piece: Piece<Card>) => {
    layer += 1
    piece.el.style.setProperty('--layer', String(layer))
  }

  const release = (created: readonly Piece<Card>[]) => {
    // Uma leitura só, para todas partirem de onde foram postas.
    void cards.offsetWidth
    for (const { el } of created) el.classList.remove('still')
  }

  const remove = (piece: Piece<Card>) => {
    piece.giveUpWaiting()
    piece.el.remove()
    if (pieces.get(piece.card.id) === piece) pieces.delete(piece.card.id)
  }

  const flashElement = (el: HTMLElement, frames: Keyframe[], duration: number) => {
    effects.append(el)
    timeline.play(el, frames, { duration, easing: 'ease-out', fill: 'both' }, () =>
      el.remove(),
    )
  }

  const effect = (className: string, text = ''): HTMLElement => {
    const el = document.createElement('div')
    el.className = className
    el.textContent = text
    return el
  }

  const centerOf = ({ spot }: Piece<Card>): Point => ({
    x: spot.x + size.width / 2,
    y: spot.y + size.height / 2,
  })

  const frameOf = (piece: Piece<Card>): Box => {
    const width = size.width * piece.spot.scale
    const height = size.height * piece.spot.scale
    const { x, y } = centerOf(piece)
    return { x: x - width / 2, y: y - height / 2, width, height }
  }

  const covers = (piece: Piece<Card>, { x, y }: Point): boolean => {
    const { width, height } = frameOf(piece)
    const center = centerOf(piece)
    // Desfaz o giro da carta, para comparar o ponto com um retângulo reto.
    const turn = (-piece.spot.turn * Math.PI) / 180
    const dx = x - center.x
    const dy = y - center.y
    const acrossX = dx * Math.cos(turn) - dy * Math.sin(turn)
    const acrossY = dx * Math.sin(turn) + dy * Math.cos(turn)
    return Math.abs(acrossX) <= width / 2 && Math.abs(acrossY) <= height / 2
  }

  const layerOf = ({ el }: Piece<Card>): number =>
    Number(el.style.getPropertyValue('--layer'))

  const setPlayable = ({ el }: Piece<Card>, playable: boolean) => {
    el.classList.toggle('playable', playable)
    if (playable) el.removeAttribute('tabindex')
    else el.tabIndex = 0
  }

  return {
    timeline,
    pieces,
    pace,
    /*
     * Mede tudo de uma vez. Medir durante a jogada obrigaria o navegador a refazer o layout no meio
     * da animação, e pegaria a mesa fora do lugar enquanto ela treme.
     */
    measure: (places, slot) => {
      for (const el of [board, cards])
        for (const shake of el.getAnimations()) shake.cancel()
      for (const el of [...places, slot]) boxes.set(el, el.getBoundingClientRect())
      const box = boxOf(slot)
      const width = Math.floor(Math.min(box.width, box.height * CARD_RATIO))
      size = { width, height: Math.floor(width / CARD_RATIO) }
      cards.style.setProperty('--card-width', `${size.width}px`)
      cards.style.setProperty('--card-height', `${size.height}px`)
    },
    settle: () => {
      for (const piece of pieces.values()) {
        piece.el.classList.add('still')
        place(piece, piece.goal())
      }
      release([...pieces.values()])
    },
    boxOf,
    at,
    over: (target, { scale = 1, turn = 0, shift = 0 } = {}) => {
      const { x, y } = centerOfBox(boxOf(target))
      return at({ x: x + shift, y }, scale, turn)
    },
    fitting: (target) => boxOf(target).height / size.height,
    cardHeight: () => size.height,
    centerOf,
    frameOf,
    pieceUnder: (point) =>
      [...pieces.values()]
        .filter((piece) => covers(piece, point))
        .reduce<Piece<Card> | null>(
          (top, piece) => (top && layerOf(top) > layerOf(piece) ? top : piece),
          null,
        ),
    setPlayable,
    isPlayable: ({ el }) => el.classList.contains('playable'),
    place,
    raise,
    move: (piece, goal, delay = 0, onLeave) => {
      piece.giveUpWaiting()
      piece.goal = goal
      piece.giveUpWaiting = timeline.after(pace(delay), () => {
        raise(piece)
        place(piece, goal())
        onLeave?.()
      })
    },
    create: (card, goal, faceDown = false) => {
      const face = faceOf(card)
      const el = document.createElement('table-card') as TableCardElement
      el.className = 'still'
      el.style.setProperty('--light', face.light)
      el.toggleAttribute('face-down', faceDown)
      el.setAttribute('suit', face.suit)
      el.setAttribute('rank', face.rank)
      el.setAttribute('art', face.art)
      el.setAttribute('back', face.back)
      el.setAttribute('role', 'group')
      el.setAttribute('aria-label', face.name)
      const piece: Piece<Card> = {
        card,
        el,
        spot: goal(),
        goal,
        readyAt: 0,
        giveUpWaiting: () => {},
      }
      pieces.get(card.id)?.el.remove()
      pieces.set(card.id, piece)
      cards.append(el)
      raise(piece)
      place(piece, piece.spot)
      setPlayable(piece, false)
      return piece
    },
    release,
    remove,
    pieceAt: (target) => {
      const el = target instanceof Element ? target.closest('table-card.playable') : null
      return el ? ([...pieces.values()].find((piece) => piece.el === el) ?? null) : null
    },
    isReady: ({ readyAt }) => performance.now() >= readyAt,
    flash: (className, frames, duration) =>
      flashElement(effect(className), frames, duration),
    popNumber: (text, { x, y }, kind) => {
      const el = effect(`pop ${kind}`, text)
      el.style.left = `${Math.min(innerWidth - POP_MARGIN, Math.max(POP_MARGIN, x))}px`
      el.style.top = `${y - 40}px`
      const frames = calm.matches
        ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
        : [
            { opacity: 0, scale: 0.4 },
            { opacity: 1, scale: 1.3, offset: 0.14 },
            { opacity: 1, scale: 1, translate: '-50% 0', offset: 0.3 },
            { opacity: 1, translate: '-50% -1.5rem', offset: 0.75 },
            { opacity: 0, translate: '-50% -3rem' },
          ]
      flashElement(el, frames, 900)
    },
    shake: (force) => {
      if (calm.matches) return
      const reach = 3 + 14 * force
      const frames = [0, -1, 0.8, -0.6, 0.4, -0.2, 0].map((way, i) => ({
        translate: `${way * reach}px ${i % 2 === 1 ? way * reach * 0.6 : 0}px`,
      }))
      for (const el of [board, cards])
        timeline.play(el, frames, { duration: 220 + 260 * force })
    },
    lunge: (piece, target, scale, duration) => {
      const body = piece.el.querySelector('.body')
      if (!body || calm.matches) return
      const from = centerOf(piece)
      const unit = piece.spot.scale
      const dx = (target.x - from.x) / unit
      const dy = (target.y - from.y) / unit
      const frames = [
        { transform: 'none' },
        {
          transform: `translate(${dx * -0.12}px, ${dy * -0.12}px)`,
          offset: 0.25,
          easing: 'cubic-bezier(.7, 0, 1, .6)',
        },
        { transform: `translate(${dx}px, ${dy}px) scale(${scale / unit})`, offset: 0.5 },
        { transform: 'none' },
      ]
      timeline.play(body, frames, { duration })
    },
    clear: () => {
      timeline.clear()
      for (const piece of [...pieces.values()]) remove(piece)
      effects.replaceChildren()
    },
  }
}
