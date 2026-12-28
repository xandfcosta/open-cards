import type { LifeBarElement } from '../components/life-bar'
import type { TableCardElement } from '../components/table-card'
import { calm } from '../effects/calm'
import { playSound } from '../effects/sound'
import type { Point, Sparks } from '../effects/sparks'
import { createTimeline } from '../effects/timeline'
import { BACK, figureOf, lightOf } from './art'
import * as sounds from './sounds'
import type { CardView, Choice, GameView, Move } from './view'

export interface StageParts {
  /** O que treme com um golpe. */
  readonly board: HTMLElement
  readonly cards: HTMLElement
  readonly effects: HTMLElement
  readonly slots: readonly HTMLElement[]
  readonly dungeon: HTMLElement
  readonly discard: HTMLElement
  /** O lugar da arma, e o espaço até onde os monstros mortos com ela podem se espalhar. */
  readonly holder: HTMLElement
  readonly holderLimit: HTMLElement
  readonly lifeBar: LifeBarElement
  readonly sparks: Sparks
  /** A partida acabou, e a última jogada já foi vista. */
  onOver(): void
}

export interface Spot {
  readonly x: number
  readonly y: number
  readonly scale: number
  readonly turn: number
}

/** Uma carta na mesa é sempre o mesmo elemento: ele anda de um lugar a outro. */
export interface Piece {
  readonly card: CardView
  readonly el: TableCardElement
  choices: readonly Choice[]
  spot: Spot
  /** Onde a carta deve estar. É refeito quando a janela muda de tamanho. */
  goal: () => Spot
  /** Antes disso, um toque era para a carta que estava no lugar desta. */
  readyAt: number
  giveUpWaiting: () => void
}

export interface Stage {
  show(view: GameView): void
  measure(): void
  pieceAt(target: EventTarget | null): Piece | null
  isReady(piece: Piece): boolean
  /** Todas as cartas da sala já chegaram. */
  isSettled(): boolean
  place(piece: Piece, spot: Spot): void
  raise(piece: Piece): void
  preview(choice: Choice | null): void
  pause(): void
  resume(): void
  clear(): void
}

const CARD_RATIO = 5 / 7
const DEAL_MS = 110
const TRAVEL_MS = 380
const ENTRANCE_MS = 480
const ENDING_MS = 1050
const RETIRE_MS = 700
/** Dano a partir do qual o golpe tem a força máxima. */
const HEAVY_BLOW = 14

const SUIT_NAME = { clubs: 'paus', spades: 'espadas', hearts: 'copas', diamonds: 'ouros' }

const nameOf = (card: CardView): string =>
  `${figureOf(card).name} ${card.value} de ${SUIT_NAME[card.suit]}`

const centerOf = ({ x, y, width, height }: DOMRect): Point => ({
  x: x + width / 2,
  y: y + height / 2,
})

/** O descarte fica meio desarrumado, mas cada carta sempre do mesmo jeito. */
const tiltOf = ({ value, suit }: CardView): number =>
  ((value * 53 + suit.length * 37) % 13) - 6

/**
 * As cartas em cima da mesa: põe cada uma no lugar e anima o que aconteceu. Recebe só a view, então
 * serve a quem joga e a quem assiste, e nunca decide nada. O estado final vale na hora: nenhuma
 * animação segura a próxima jogada.
 */
export const createStage = (parts: StageParts): Stage => {
  const { board, cards, effects, slots, dungeon, discard, holder, lifeBar, sparks } =
    parts
  const timeline = createTimeline()
  const pieces = new Map<string, Piece>()
  const boxes = new Map<HTMLElement, DOMRect>()
  let size = { width: 1, height: 1 }
  let layer = 1
  let last: GameView | null = null

  const pace = (ms: number): number => (calm.matches ? 0 : ms)

  /* Lugares */

  /**
   * Mede tudo de uma vez, com a mesa parada. Medir durante a jogada obrigaria o navegador a refazer
   * o layout no meio da animação, e pegaria a mesa fora do lugar enquanto ela treme.
   */
  const measureBoxes = () => {
    for (const el of [board, cards])
      for (const shake of el.getAnimations()) shake.cancel()
    for (const el of [...slots, dungeon, discard, holder, parts.holderLimit, lifeBar])
      boxes.set(el, el.getBoundingClientRect())
    const slot = boxOf(slots[0] ?? board)
    const width = Math.min(slot.width, slot.height * CARD_RATIO)
    size = { width, height: width / CARD_RATIO }
    cards.style.setProperty('--card-width', `${size.width}px`)
    cards.style.setProperty('--card-height', `${size.height}px`)
  }

  const boxOf = (el: HTMLElement): DOMRect => boxes.get(el) ?? new DOMRect()

  const over = (el: HTMLElement, { scale = 1, turn = 0, shift = 0 } = {}): Spot => {
    const center = centerOf(boxOf(el))
    return {
      x: center.x - size.width / 2 + shift,
      y: center.y - size.height / 2,
      scale,
      turn,
    }
  }

  const fitting = (el: HTMLElement): number => boxOf(el).height / size.height

  const inSlot = (index: number) => () => over(slots[index] ?? board)
  const onDungeon = () => over(dungeon, { scale: fitting(dungeon) })
  const onDiscard = (card: CardView) => () =>
    over(discard, { scale: fitting(discard), turn: tiltOf(card) })
  /** Cada morto cobre o anterior e deixa o número à mostra, como na mesa de verdade. */
  const onHolder =
    (index = 0, total = 0) =>
    () => {
      const box = boxOf(holder)
      const free = Math.max(40, boxOf(parts.holderLimit).left - box.right - 16)
      const step = Math.min(box.width / 2, free / Math.max(1, total))
      return over(holder, {
        scale: fitting(holder),
        turn: index === 0 ? 0 : 2,
        shift: index * step,
      })
    }

  /* Cartas */

  const place = (piece: Piece, spot: Spot) => {
    piece.spot = spot
    const { style } = piece.el
    style.setProperty('--x', `${spot.x}px`)
    style.setProperty('--y', `${spot.y}px`)
    style.setProperty('--scale', String(spot.scale))
    style.setProperty('--turn', `${spot.turn}deg`)
  }

  const raise = (piece: Piece) => {
    layer += 1
    piece.el.style.setProperty('--layer', String(layer))
  }

  /** Leva a carta a um lugar. Um destino novo vale no lugar do que ainda estava esperando. */
  const move = (piece: Piece, goal: () => Spot, delay = 0, onLeave?: () => void) => {
    piece.giveUpWaiting()
    piece.goal = goal
    piece.giveUpWaiting = timeline.after(pace(delay), () => {
      raise(piece)
      place(piece, goal())
      onLeave?.()
    })
  }

  const create = (card: CardView, goal: () => Spot, faceDown = false): Piece => {
    const el = document.createElement('table-card') as TableCardElement
    el.className = 'still'
    el.style.setProperty('--light', lightOf(card))
    el.toggleAttribute('face-down', faceDown)
    el.setAttribute('suit', card.suit)
    el.setAttribute('rank', String(card.value))
    el.setAttribute('art', figureOf(card).art)
    el.setAttribute('back', BACK)
    el.setAttribute('role', 'group')
    el.setAttribute('aria-label', nameOf(card))
    const piece: Piece = {
      card,
      el,
      choices: [],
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
    return piece
  }

  /** Solta as cartas recém-criadas para que o próximo lugar delas seja animado. */
  const release = (created: readonly Piece[]) => {
    // Uma leitura só, para todas partirem de onde foram postas.
    void cards.offsetWidth
    for (const { el } of created) el.classList.remove('still')
  }

  const remove = (piece: Piece) => {
    piece.el.remove()
    if (pieces.get(piece.card.id) === piece) pieces.delete(piece.card.id)
  }

  const offer = (piece: Piece, choices: readonly Choice[]) => {
    piece.choices = choices
    piece.el.classList.toggle('playable', choices.length > 0)
    piece.el.choices = choices.map(
      ({ fight, label, effect, shortLabel, shortEffect }) => ({
        id: fight,
        label: shortLabel,
        value: shortEffect,
        name: `${nameOf(piece.card)}: ${label}, ${effect}`,
      }),
    )
  }

  /** A carta sai da sala: para de responder e vai para cima das outras. */
  const leaveRoom = (piece: Piece) => {
    piece.el.classList.remove('in-room', 'playable')
    raise(piece)
  }

  const toDiscard = (piece: Piece, delay: number) => {
    leaveRoom(piece)
    move(piece, onDiscard(piece.card), delay, () => playSound(sounds.card))
  }

  const deal = (view: GameView, dealt: readonly CardView[], delay: number) => {
    const created = dealt.map((card) => create(card, onDungeon, true))
    release(created)
    for (const [i, piece] of created.entries()) {
      const slot = view.room.findIndex(({ card }) => card.id === piece.card.id)
      const wait = delay + 1 + i * DEAL_MS
      piece.readyAt = performance.now() + pace(wait + 260)
      piece.el.classList.add('in-room')
      move(piece, inSlot(slot), wait, () => {
        piece.el.removeAttribute('face-down')
        playSound(sounds.card)
      })
    }
  }

  /* Efeitos */

  const flash = (el: HTMLElement, frames: Keyframe[], duration: number) => {
    effects.append(el)
    const options: KeyframeAnimationOptions = {
      duration,
      easing: 'ease-out',
      fill: 'both',
    }
    timeline.play(el, frames, options, () => el.remove())
  }

  const effect = (className: string, text = ''): HTMLElement => {
    const el = document.createElement('div')
    el.className = className
    el.textContent = text
    return el
  }

  const popNumber = (
    text: string,
    { x, y }: Point,
    kind: 'loss' | 'gain' | 'nothing',
  ) => {
    const el = effect(`pop ${kind}`, text)
    el.style.left = `${Math.min(innerWidth - 70, Math.max(70, x))}px`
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
    flash(el, frames, 900)
  }

  const shake = (force: number) => {
    if (calm.matches) return
    const reach = 3 + 14 * force
    const frames = [0, -1, 0.8, -0.6, 0.4, -0.2, 0].map((way, i) => ({
      translate: `${way * reach}px ${i % 2 === 1 ? way * reach * 0.6 : 0}px`,
    }))
    for (const el of [board, cards])
      timeline.play(el, frames, { duration: 220 + 260 * force })
  }

  const hurt = (damage: number, at: Point, health: number) => {
    const force = Math.min(1, damage / HEAVY_BLOW)
    playSound(sounds.blow, force)
    navigator.vibrate?.(Math.round(30 + 170 * force))
    popNumber(`−${damage}`, at, 'loss')
    flash(effect('flash'), [{ opacity: 0.15 + 0.4 * force }, { opacity: 0 }], 360)
    shake(force)
    lifeBar.value = health
  }

  const centerOfPiece = ({ spot }: Piece): Point => ({
    x: spot.x + size.width / 2,
    y: spot.y + size.height / 2,
  })

  /** Avanço e volta da carta, por cima do lugar em que ela está. */
  const lunge = (piece: Piece, target: Point, scale: number, duration: number) => {
    const body = piece.el.querySelector('.body')
    if (!body || calm.matches) return
    const from = centerOfPiece(piece)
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
  }

  /** Logo acima do meio da barra de vida, onde os golpes e as curas aparecem. */
  const aboveLifeBar = (height = 0): Point => {
    const box = boxOf(lifeBar)
    return { x: centerOf(box).x, y: box.top - height }
  }

  /* O que aconteceu. Cada gesto devolve quando a próxima sala pode chegar. */

  const cutDown = (piece: Piece, damage: number, before: GameView, view: GameView) => {
    const at = centerOfPiece(piece)
    const weapon = pieces.get(before.weapon.id)
    leaveRoom(piece)
    if (weapon) {
      raise(weapon)
      lunge(weapon, at, 0.75, 300)
    }
    timeline.after(pace(150), () => {
      playSound(sounds.blade)
      piece.el.setAttribute('scarred', '')
      sparks.burst(at, 26, '#ffe2a8')
      if (damage > 0) {
        hurt(damage, at, view.health)
        return
      }
      navigator.vibrate?.(15)
      shake(0.1)
    })
    const total = before.slain.length + 1
    move(piece, onHolder(total, total), 380, () => playSound(sounds.card))
    for (const [i, { id }] of before.slain.entries()) {
      const slain = pieces.get(id)
      if (!slain) continue
      slain.goal = onHolder(i + 1, total)
      place(slain, slain.goal())
    }
    return 520
  }

  const wrestle = (piece: Piece, damage: number, view: GameView) => {
    leaveRoom(piece)
    lunge(piece, centerOf(boxOf(lifeBar)), 1.12, TRAVEL_MS)
    timeline.after(pace(190), () => {
      sparks.burst(aboveLifeBar(), 10 + damage * 3, '#ff5a45')
      hurt(damage, aboveLifeBar(90), view.health)
    })
    toDiscard(piece, 390)
    return 480
  }

  const drink = (piece: Piece, healed: number, view: GameView) => {
    leaveRoom(piece)
    move(piece, () => ({
      ...over(lifeBar, { scale: fitting(discard) * 1.2, shift: -24 }),
      y: boxOf(lifeBar).top - size.height * 0.72,
    }))
    timeline.after(pace(260), () => {
      playSound(sounds.gulp, healed / 10)
      navigator.vibrate?.([12, 60, 12])
      lifeBar.value = view.health
      sparks.burst(aboveLifeBar(), 24, '#ff9fb6')
      if (healed > 0) popNumber(`+${healed}`, aboveLifeBar(90), 'gain')
      if (!calm.matches)
        flash(
          effect('tide'),
          [{ opacity: 0 }, { opacity: 0.5, offset: 0.3 }, { opacity: 0 }],
          800,
        )
    })
    // Fica um instante sobre a barra antes de ir embora. Não usa `toDiscard`, que cancelaria a ida.
    timeline.after(pace(620), () => toDiscard(piece, 0))
    return 560
  }

  const waste = (piece: Piece) => {
    popNumber('Sem efeito', centerOfPiece(piece), 'nothing')
    playSound(sounds.shatter)
    piece.el.classList.add('wasted')
    toDiscard(piece, 260)
    return 380
  }

  const equip = (piece: Piece, before: GameView) => {
    if (before.armed)
      for (const [i, { id }] of [before.weapon, ...before.slain].entries()) {
        const old = pieces.get(id)
        if (old) toDiscard(old, i * 40)
      }
    leaveRoom(piece)
    move(piece, onHolder(), 60)
    timeline.after(pace(340), () => {
      playSound(sounds.equip, piece.card.value / 10)
      navigator.vibrate?.(20)
      sparks.burst(centerOf(boxOf(holder)), 16, '#cfe8ea')
      const body = piece.el.querySelector('.body')
      if (body && !calm.matches)
        timeline.play(body, [{ transform: 'scale(1.25)' }, { transform: 'none' }], {
          duration: 260,
        })
    })
    return 340
  }

  const avoid = (avoided: readonly { readonly id: string }[]) => {
    for (const [i, { id }] of avoided.entries()) {
      const piece = pieces.get(id)
      if (!piece) continue
      leaveRoom(piece)
      const delay = 1 + i * 70
      move(piece, onDungeon, delay, () => {
        piece.el.setAttribute('face-down', '')
        playSound(sounds.card)
      })
      timeline.after(pace(delay + 400), () => remove(piece))
    }
    navigator.vibrate?.(30)
    return 460
  }

  const finish = (won: boolean) => {
    timeline.after(calm.matches ? 200 : ENDING_MS, () => {
      playSound(won ? sounds.victory : sounds.defeat)
      navigator.vibrate?.(won ? [40, 60, 40, 60, 120] : 400)
      parts.onOver()
    })
    return 0
  }

  const perform = (
    event: Move,
    before: GameView,
    view: GameView,
    wait: number,
  ): number => {
    switch (event.type) {
      case 'room-avoided':
        return avoid(event.cards)
      case 'room-dealt': {
        const ids = new Set(event.cards.map(({ id }) => id))
        const dealt = view.room.filter(({ filled, card }) => filled && ids.has(card.id))
        deal(
          view,
          dealt.map(({ card }) => card),
          wait,
        )
        return wait
      }
      case 'game-won':
      case 'game-lost':
        return finish(event.type === 'game-won')
    }
    const piece = pieces.get(event.card.id)
    if (!piece) return 0
    switch (event.type) {
      case 'monster-slain':
        return event.fight === 'weapon'
          ? cutDown(piece, event.damage, before, view)
          : wrestle(piece, event.damage, view)
      case 'potion-drunk':
        return drink(piece, event.healed, view)
      case 'potion-wasted':
        return waste(piece)
      case 'weapon-equipped':
        return equip(piece, before)
    }
  }

  /* Mesa inteira */

  const clear = () => {
    timeline.clear()
    for (const piece of [...pieces.values()]) remove(piece)
    effects.replaceChildren()
  }

  /** Monta a mesa do zero: ao abrir a página, numa partida nova ou depois de perder jogadas. */
  const lay = (view: GameView) => {
    clear()
    measureBoxes()
    lifeBar.value = view.health
    const total = view.slain.length
    release([
      ...view.discardTop.map((card) => create(card, onDiscard(card))),
      ...view.slain.map((card, i) => {
        const piece = create(card, onHolder(i + 1, total))
        piece.el.setAttribute('scarred', '')
        return piece
      }),
      ...(view.armed ? [create(view.weapon, onHolder())] : []),
    ])
    const inRoom = view.room.filter(({ filled }) => filled).map(({ card }) => card)
    deal(view, inRoom, ENTRANCE_MS)
    // Espera a tela que contém a mesa ficar pronta para ouvir.
    if (view.status !== 'playing') timeline.after(ENTRANCE_MS, parts.onOver)
  }

  const play = (before: GameView, view: GameView) => {
    let wait = 0
    for (const event of view.moves)
      wait = Math.max(wait, perform(event, before, view, wait))
    const onTable = new Set(
      [
        ...view.room.map(({ card }) => card),
        view.weapon,
        ...view.slain,
        ...view.discardTop,
      ].map(({ id }) => id),
    )
    for (const piece of pieces.values())
      if (!onTable.has(piece.card.id))
        timeline.after(pace(RETIRE_MS), () => remove(piece))
  }

  return {
    show: (view) => {
      const before = last
      last = view
      const sameMatch = before !== null && before.match === view.match
      if (sameMatch && before.step === view.step) return
      const focused = cards.contains(document.activeElement)
      if (sameMatch && view.step === before.step + 1) play(before, view)
      else lay(view)
      for (const { filled, card, choices } of view.room) {
        const piece = pieces.get(card.id)
        if (filled && piece) offer(piece, choices)
      }
      lifeBar.preview = 0
      if (focused)
        cards
          .querySelector<HTMLElement>('.playable button')
          ?.focus({ preventScroll: true })
    },
    measure: () => {
      measureBoxes()
      for (const piece of pieces.values()) {
        piece.el.classList.add('still')
        place(piece, piece.goal())
      }
      release([...pieces.values()])
    },
    pieceAt: (target) => {
      const el = target instanceof Element ? target.closest('table-card.playable') : null
      return el ? ([...pieces.values()].find((piece) => piece.el === el) ?? null) : null
    },
    isReady: ({ readyAt }) => performance.now() >= readyAt,
    isSettled: () =>
      [...pieces.values()].every(({ readyAt }) => performance.now() >= readyAt),
    place,
    raise,
    preview: (choice) => {
      lifeBar.preview = choice?.change ?? 0
    },
    pause: timeline.pause,
    resume: timeline.resume,
    clear,
  }
}
