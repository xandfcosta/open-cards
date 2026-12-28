import {
  type CardMat,
  centerOfBox,
  createCardMat,
  type Piece as MatPiece,
} from '../components/card-mat'
import type { LifeBarElement } from '../components/life-bar'
import { calm } from '../effects/calm'
import { playSound } from '../effects/sound'
import type { Point, Sparks } from '../effects/sparks'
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

export type Piece = MatPiece<CardView>

export interface Stage {
  readonly mat: CardMat<CardView>
  show(view: GameView): void
  measure(): void
  choicesOf(piece: Piece): readonly Choice[]
  /** Todas as cartas da sala já chegaram. */
  isSettled(): boolean
  preview(choice: Choice | null): void
}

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
  const mat = createCardMat<CardView>({
    board,
    cards,
    effects,
    faceOf: (card) => ({
      suit: card.suit,
      rank: String(card.value),
      art: figureOf(card).art,
      back: BACK,
      light: lightOf(card),
      name: nameOf(card),
    }),
  })
  const { timeline, pieces, pace, boxOf, over, fitting, place, raise, move } = mat
  const { create, release, remove, popNumber, shake, lunge } = mat
  let last: GameView | null = null

  /* Lugares */

  const measureBoxes = () =>
    mat.measure(
      [...slots, dungeon, discard, holder, parts.holderLimit, lifeBar],
      slots[0] ?? board,
    )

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

  const offer = (piece: Piece, choices: readonly Choice[]) => {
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
    piece.el.classList.remove('large', 'playable')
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
      piece.el.classList.add('large')
      move(piece, inSlot(slot), wait, () => {
        piece.el.removeAttribute('face-down')
        playSound(sounds.card)
      })
    }
  }

  /* Efeitos */

  const hurt = (damage: number, at: Point, health: number) => {
    const force = Math.min(1, damage / HEAVY_BLOW)
    playSound(sounds.blow, force)
    navigator.vibrate?.(Math.round(30 + 170 * force))
    popNumber(`−${damage}`, at, 'loss')
    mat.flash('flash', [{ opacity: 0.15 + 0.4 * force }, { opacity: 0 }], 360)
    shake(force)
    lifeBar.value = health
  }

  /** Logo acima do meio da barra de vida, onde os golpes e as curas aparecem. */
  const aboveLifeBar = (height = 0): Point => {
    const box = boxOf(lifeBar)
    return { x: centerOfBox(box).x, y: box.top - height }
  }

  /* O que aconteceu. Cada gesto devolve quando a próxima sala pode chegar. */

  const cutDown = (piece: Piece, damage: number, before: GameView, view: GameView) => {
    const at = mat.centerOf(piece)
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
    lunge(piece, centerOfBox(boxOf(lifeBar)), 1.12, TRAVEL_MS)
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
      y: boxOf(lifeBar).top - mat.cardHeight() * 0.72,
    }))
    timeline.after(pace(260), () => {
      playSound(sounds.gulp, healed / 10)
      navigator.vibrate?.([12, 60, 12])
      lifeBar.value = view.health
      sparks.burst(aboveLifeBar(), 24, '#ff9fb6')
      if (healed > 0) popNumber(`+${healed}`, aboveLifeBar(90), 'gain')
      if (!calm.matches)
        mat.flash(
          'tide',
          [{ opacity: 0 }, { opacity: 0.5, offset: 0.3 }, { opacity: 0 }],
          800,
        )
    })
    // Fica um instante sobre a barra antes de ir embora. Não usa `toDiscard`, que cancelaria a ida.
    timeline.after(pace(620), () => toDiscard(piece, 0))
    return 560
  }

  const waste = (piece: Piece) => {
    popNumber('Sem efeito', mat.centerOf(piece), 'nothing')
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
      sparks.burst(centerOfBox(boxOf(holder)), 16, '#cfe8ea')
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

  /** Monta a mesa do zero: ao abrir a página, numa partida nova ou depois de perder jogadas. */
  const lay = (view: GameView) => {
    mat.clear()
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
    mat,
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
      mat.settle()
    },
    choicesOf: ({ card }) =>
      last?.room.find((slot) => slot.card.id === card.id)?.choices ?? [],
    isSettled: () => [...pieces.values()].every(mat.isReady),
    preview: (choice) => {
      lifeBar.preview = choice?.change ?? 0
    },
  }
}
