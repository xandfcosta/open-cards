import {
  type CardMat,
  centerOfBox,
  createCardMat,
  type Piece,
} from '../components/card-mat'
import type { DuelPlateElement } from '../components/duel-plate'
import { calm } from '../effects/calm'
import { playSound } from '../effects/sound'
import type { Point, Sparks } from '../effects/sparks'
import { faceOf, LIGHT } from './art'
import { NOBODY } from './seat'
import * as sounds from './sounds'
import type { CardView, EnemyView, GameView, Move } from './view'

export interface CastleParts {
  /** O que treme com um golpe. */
  readonly board: HTMLElement
  readonly cards: HTMLElement
  readonly effects: HTMLElement
  /** O lugar do inimigo, e o de onde o próximo chega. */
  readonly throne: HTMLElement
  readonly gate: HTMLElement
  readonly tavern: HTMLElement
  readonly discard: HTMLElement
  /** Onde ficam as cartas jogadas, e o tamanho de uma delas. */
  readonly played: HTMLElement
  readonly playedCard: HTMLElement
  readonly hand: HTMLElement
  /** A faixa que avisa que é com este jogador. */
  readonly cue: HTMLElement
  /** O ataque e a vida do inimigo. */
  readonly plate: DuelPlateElement
  readonly sparks: Sparks
  /** As cartas da mão ficam inteiras, lado a lado, e não em leque. */
  isSpread(): boolean
  /** O lugar de outro jogador na mesa, de onde saem as cartas dele. */
  chairOf(player: number): HTMLElement | null
  /** A partida acabou, e a última jogada já foi vista. */
  onOver(): void
}

export interface CastleStage {
  readonly mat: CardMat<CardView>
  show(view: GameView): void
  measure(): void
}

interface Gesture {
  /** Quanto o próximo acontecimento espera. */
  readonly lasts: number
  run(): void
}

const TRAVEL_MS = 380
const DEAL_MS = 80
const ENTRANCE_MS = 480
const ENDING_MS = 1100
const CUE_MS = 1700
/** Dano a partir do qual o golpe tem a força máxima. */
const HEAVY_BLOW = 20
/** Cartas que se veem viajar quando muitas mudam de monte. */
const MAX_TRAVELERS = 5
/** A parte da altura da mão que a carta ocupa. O resto é para ela subir ao ser escolhida. */
const HAND_FILL = 0.84
const LIFT = 0.2
const FAN_TURN = 1.7
const SPREAD_GAP = 8
const SPREAD_LIFT = 0.07
/** Acima disso, três colunas deixariam as cartas pequenas demais na altura. */
const THREE_COLUMNS_HOLD = 6

/** Uma carta que ninguém pode ver: só o verso aparece. */
const hiddenCard = (number: number): CardView => ({
  id: `hidden-${number}`,
  suit: 'jester',
  rank: '',
  value: 0,
  name: 'Carta virada',
})

/**
 * As cartas do castelo: põe cada uma no lugar e anima o que aconteceu. Recebe só a view de um
 * jogador e nunca decide nada. Se chegar outra jogada no meio de uma animação, a mesa pula para
 * onde já deveria estar e conta a nova.
 */
export const createCastleStage = (parts: CastleParts): CastleStage => {
  const { board, cards, effects, throne, gate, tavern, discard, played, hand } = parts
  const { plate, sparks } = parts
  const mat = createCardMat<CardView>({ board, cards, effects, faceOf })
  const { timeline, pieces, pace, boxOf, over, fitting, move } = mat
  let last: GameView | null = null
  let telling = false
  let hiddenCards = 0
  /** As cartas jogadas contra o inimigo que está à vista, na ordem. */
  let tableIds: readonly string[] = []

  const measureBoxes = () =>
    mat.measure([gate, tavern, discard, played, parts.playedCard, hand, plate], throne)

  /* Lugares */

  const onThrone = () => over(throne)
  const onGate = () => over(gate, { scale: 0.2 })
  const onTavern = () => over(tavern, { scale: fitting(tavern) })
  const onDiscard = () => over(discard, { scale: fitting(discard) })

  /** As cartas jogadas ficam lado a lado, e se cobrem quando são muitas. */
  const onPlayed = (id: string) => () => {
    const index = Math.max(0, tableIds.indexOf(id))
    const area = boxOf(played)
    const { width } = boxOf(parts.playedCard)
    const room = (area.width - width) / Math.max(1, tableIds.length - 1)
    const step = Math.min(width * 1.08, room)
    return over(played, {
      scale: fitting(parts.playedCard),
      shift: (index - (tableIds.length - 1) / 2) * step,
    })
  }

  /** O lugar de cada carta quando todas aparecem inteiras. Deitado, cabem numa fileira só. */
  const spreadSpot = (index: number, count: number, selected: boolean) => {
    const area = boxOf(hand)
    const wide = area.width > area.height * 1.6
    const columns = wide ? count : count <= THREE_COLUMNS_HOLD ? 3 : 4
    const rows = Math.ceil(count / columns)
    // Com poucas cartas a mão não cresce: elas ficam do tamanho de duas fileiras.
    const fitted = wide ? 1 : Math.max(2, rows)
    const width = Math.min(
      (area.width - SPREAD_GAP * (columns - 1)) / columns,
      ((area.height / fitted - SPREAD_GAP) * 5) / 7,
    )
    const height = (width * 7) / 5
    const row = Math.floor(index / columns)
    const inRow = Math.min(columns, count - row * columns)
    const fromMiddle = (index % columns) - (inRow - 1) / 2
    const above = (rows - 1 - row) * (height + SPREAD_GAP)
    return mat.at(
      {
        x: area.x + area.width / 2 + fromMiddle * (width + SPREAD_GAP),
        y: area.bottom - height / 2 - above - (selected ? height * SPREAD_LIFT : 0),
      },
      height / mat.cardHeight(),
    )
  }

  const inHand = (id: string) => () => {
    const cards = last?.hand ?? []
    const index = Math.max(
      0,
      cards.findIndex((card) => card.id === id),
    )
    if (parts.isSpread())
      return spreadSpot(index, cards.length, cards[index]?.selected === true)
    const area = boxOf(hand)
    const height = area.height * HAND_FILL
    const width = (height * 5) / 7
    const step = Math.min(
      width * 0.94,
      (area.width - width - 8) / Math.max(1, cards.length - 1),
    )
    const fromMiddle = index - (cards.length - 1) / 2
    const lift = cards[index]?.selected ? height * LIFT : 0
    return mat.at(
      {
        x: area.x + area.width / 2 + fromMiddle * step,
        y: area.bottom - height / 2 + fromMiddle ** 2 * 0.7 - lift,
      },
      height / mat.cardHeight(),
      fromMiddle * FAN_TURN,
    )
  }

  /** O lugar de quem não está com a mão à vista. */
  const atChair = (player: number) => {
    const box = parts.chairOf(player)?.getBoundingClientRect() ?? boxOf(gate)
    return () => mat.at(centerOfBox(box), 0.2)
  }

  const isMine = (player: number): boolean => player === last?.seat

  /* Cartas */

  const offer = (piece: Piece<CardView>) => {
    const card = last?.hand.find(({ id }) => id === piece.card.id)
    const playable = card !== undefined && last?.canSelect === true
    mat.setPlayable(piece, playable)
    piece.el.classList.toggle('chosen', card?.selected === true)
    piece.el.choices = playable
      ? [
          {
            id: 'pick',
            label: '',
            value: '',
            name: `${card.name}${card.selected ? ', escolhida' : ''}`,
          },
        ]
      : []
  }

  /** Acerta a mão: a ordem, a distância entre as cartas e quais estão escolhidas. */
  const arrangeHand = () => {
    for (const [index, { id }] of (last?.hand ?? []).entries()) {
      const piece = pieces.get(id)
      if (!piece) continue
      offer(piece)
      if (!mat.isReady(piece) || piece.el.classList.contains('held')) continue
      piece.goal = inHand(id)
      piece.el.style.setProperty('--layer', String(index + 1))
      mat.place(piece, piece.goal())
    }
  }

  const dealToHand = (dealt: readonly CardView[], delay: number) => {
    const created = dealt.map((card) => mat.create(card, onTavern, true))
    mat.release(created)
    for (const [i, piece] of created.entries()) {
      const wait = delay + 1 + i * DEAL_MS
      piece.readyAt = performance.now() + pace(wait + TRAVEL_MS)
      move(piece, inHand(piece.card.id), wait, () => {
        piece.el.removeAttribute('face-down')
        playSound(sounds.card)
      })
    }
    const arrival = delay + created.length * DEAL_MS + TRAVEL_MS + 40
    timeline.after(pace(arrival), arrangeHand)
  }

  /** Leva a carta embora da mesa, virada para baixo. */
  const send = (
    piece: Piece<CardView>,
    goal: () => ReturnType<typeof onDiscard>,
    delay = 0,
  ) => {
    mat.setPlayable(piece, false)
    piece.el.classList.remove('chosen')
    move(piece, goal, delay, () => {
      piece.el.classList.remove('large')
      piece.el.setAttribute('face-down', '')
      playSound(sounds.card)
    })
    timeline.after(pace(delay + TRAVEL_MS + 40), () => mat.remove(piece))
  }

  /** Cartas viradas indo de um monte a outro, ou para a mão de alguém. */
  const sendHidden = (
    count: number,
    from: () => ReturnType<typeof onDiscard>,
    to: () => ReturnType<typeof onDiscard>,
  ) => {
    const travelers = Array.from({ length: Math.min(count, MAX_TRAVELERS) }, () => {
      hiddenCards += 1
      return mat.create(hiddenCard(hiddenCards), from, true)
    })
    mat.release(travelers)
    for (const [i, piece] of travelers.entries()) send(piece, to, 1 + i * DEAL_MS)
  }

  /** As cartas que alguém tirou da mão. As dos outros aparecem no lugar deles. */
  const fromHand = (player: number, shown: readonly CardView[]) => {
    const taken = shown.map(
      (card) => pieces.get(card.id) ?? mat.create(card, atChair(player)),
    )
    mat.release(taken)
    return taken
  }

  /* O inimigo */

  const enemyPiece = () => pieces.get(last?.enemy.card.id ?? '')

  const describe = (enemy: EnemyView) => {
    plate.fullHealth = enemy.health
    plate.health = enemy.healthLeft
    plate.fullAttack = enemy.fullAttack
    plate.attack = enemy.attack
    const piece = pieces.get(enemy.card.id)
    if (piece) piece.el.caption = enemy.immunity
  }

  const summon = (enemy: EnemyView, delay: number) => {
    const piece = mat.create(enemy.card, onGate, true)
    mat.release([piece])
    describe(enemy)
    move(piece, onThrone, delay + 1, () => {
      piece.el.classList.add('large')
      piece.el.removeAttribute('face-down')
      playSound(sounds.reveal)
    })
  }

  const pulseAttack = () => {
    for (const number of plate.querySelectorAll('.attack b'))
      timeline.play(number, [{ scale: 1 }, { scale: 1.6, offset: 0.3 }, { scale: 1 }], {
        duration: pace(420),
      })
  }

  const above = (place: HTMLElement): Point => {
    const { x, y } = centerOfBox(boxOf(place))
    return { x, y: y - 10 }
  }

  /** O ataque é a metade esquerda da placa. */
  const aboveAttack = (): Point => {
    const { x, y, width } = boxOf(plate)
    return { x: x + width / 4, y: y - 10 }
  }

  /** O lugar de um jogador na mesa. No solo não há cadeiras, e ele é a própria mão. */
  const pointOf = (player: number): Point => {
    const chair = parts.chairOf(player)
    return chair ? centerOfBox(chair.getBoundingClientRect()) : above(hand)
  }

  /* O que aconteceu, um gesto para cada fato. */

  const gestureFor = (move: Move, before: GameView, view: GameView): Gesture | null => {
    const { enemy } = before
    switch (move.type) {
      case 'cards-played':
        return {
          lasts: 400 + move.cards.length * 60,
          run: () => {
            tableIds = [...tableIds, ...move.cards.map(({ id }) => id)]
            for (const id of tableIds) {
              const piece = pieces.get(id)
              if (piece) mat.place(piece, piece.goal())
            }
            for (const [i, piece] of fromHand(move.player, move.cards).entries()) {
              mat.setPlayable(piece, false)
              piece.el.classList.remove('chosen')
              // Aqui `move` é o fato, e não a viagem da carta.
              mat.move(piece, onPlayed(piece.card.id), 1 + i * 60, () =>
                playSound(sounds.card),
              )
            }
          },
        }
      case 'shield-raised':
        return {
          lasts: 380,
          run: () => {
            const immune = enemy.immuneTo === 'spades'
            const point = aboveAttack()
            playSound(immune ? sounds.shatter : sounds.shield)
            mat.popNumber(
              immune ? 'Imune' : `−${move.amount}`,
              point,
              immune ? 'nothing' : 'gain',
            )
            if (immune) return
            plate.attack = Math.max(0, enemy.attack - move.amount)
            pulseAttack()
            sparks.burst(point, 18, LIGHT.spades)
          },
        }
      case 'tavern-healed':
        return move.count === 0
          ? null
          : {
              lasts: 460,
              run: () => {
                playSound(sounds.heal)
                sendHidden(move.count, onDiscard, onTavern)
                mat.popNumber(`+${move.count}`, above(tavern), 'gain')
              },
            }
      case 'cards-drawn':
        return move.draws.length === 0
          ? null
          : {
              lasts: 420,
              run: () => {
                for (const draw of move.draws) {
                  if (!isMine(draw.player)) {
                    sendHidden(draw.count, onTavern, atChair(draw.player))
                    continue
                  }
                  const ids = new Set(draw.cards?.map(({ id }) => id))
                  dealToHand(
                    view.hand.filter(({ id }) => ids.has(id)),
                    0,
                  )
                }
              },
            }
      case 'enemy-damaged':
        return {
          lasts: 560,
          run: () => {
            const target = above(throne)
            const force = Math.min(1, move.damage / HEAVY_BLOW)
            const attackers = view.moves.flatMap((fact) =>
              fact.type === 'cards-played' ? fact.cards : [],
            )
            for (const { id } of attackers) {
              const piece = pieces.get(id)
              if (piece) mat.lunge(piece, target, 0.6, 340)
            }
            timeline.after(pace(170), () => {
              playSound(sounds.blade)
              playSound(sounds.blow, force)
              navigator.vibrate?.(Math.round(20 + 60 * force))
              sparks.burst(target, Math.round(16 + 40 * force), '#ffe2a8')
              mat.popNumber(`−${move.damage}`, target, 'loss')
              mat.shake(force * 0.6)
              plate.health = Math.max(0, enemy.healthLeft - move.damage)
            })
          },
        }
      case 'enemy-defeated':
        return {
          lasts: 720,
          run: () => {
            const fallen = pieces.get(enemy.card.id)
            fallen?.el.setAttribute('scarred', '')
            playSound(sounds.shatter)
            navigator.vibrate?.([30, 40, 60])
            sparks.burst(above(throne), 60, LIGHT[enemy.card.suit])
            if (move.exact) mat.popNumber('Dano exato!', above(throne), 'nothing')
            // O último rei fica à vista na tela do fim.
            if (view.status === 'won') return
            if (fallen) send(fallen, move.exact ? onTavern : onDiscard, 330)
            for (const [i, id] of tableIds.entries()) {
              const piece = pieces.get(id)
              if (piece) send(piece, onDiscard, 200 + i * 35)
            }
            tableIds = []
          },
        }
      case 'enemy-revealed':
        return { lasts: 520, run: () => summon(view.enemy, 0) }
      case 'immunity-cancelled':
        return {
          lasts: 420,
          run: () => {
            playSound(sounds.sealBroken)
            sparks.burst(above(throne), 40, LIGHT.jester)
            mat.shake(0.25)
            describe(view.enemy)
          },
        }
      case 'enemy-attacked':
        return {
          lasts: 420,
          run: () => {
            const piece = enemyPiece()
            const { x, y } = above(throne)
            if (piece) mat.lunge(piece, { x, y: y + 36 }, 1.1, 420)
            playSound(sounds.threat)
            pulseAttack()
          },
        }
      case 'damage-suffered':
        return {
          lasts: 520,
          run: () => {
            const force = Math.min(1, move.attack / HEAVY_BLOW)
            const target = isMine(move.player) ? above(hand) : pointOf(move.player)
            const piece = enemyPiece()
            if (piece) mat.lunge(piece, target, 0.8, 380)
            for (const [i, card] of fromHand(move.player, move.cards).entries())
              send(card, onDiscard, 220 + i * 50)
            timeline.after(pace(190), () => {
              playSound(sounds.blow, force)
              mat.popNumber(`−${move.attack}`, target, 'loss')
              sparks.burst(target, 26, '#ff5a45')
              if (!isMine(move.player)) return
              navigator.vibrate?.(Math.round(40 + 160 * force))
              mat.flash('flash', [{ opacity: 0.15 + 0.35 * force }, { opacity: 0 }], 360)
              mat.shake(force)
            })
          },
        }
      case 'yielded':
        return {
          lasts: 320,
          run: () => {
            const { x, y } = pointOf(move.player)
            mat.popNumber('Passou', { x, y: y + 40 }, 'nothing')
          },
        }
      case 'jester-flipped':
        return {
          lasts: 420,
          run: () => {
            playSound(sounds.sealBroken)
            for (const [i, piece] of fromHand(move.player, move.discarded).entries())
              send(piece, onDiscard, 1 + i * 35)
          },
        }
      // Quem avisa da vez é `announce`, e só na mesa entre amigos.
      case 'turn-started':
        return null
      case 'game-won':
      case 'game-lost':
      case 'game-abandoned':
        return {
          lasts: 0,
          run: () => {
            timeline.after(pace(ENDING_MS), () => {
              const won = move.type === 'game-won'
              playSound(won ? sounds.victory : sounds.defeat)
              navigator.vibrate?.(won ? [40, 60, 40, 60, 120] : 400)
              parts.onOver()
            })
          },
        }
    }
  }

  const ring = () => {
    playSound(sounds.yourTurn)
    navigator.vibrate?.([70, 60, 70])
  }

  /** Mostra que é com este jogador, depois de `delay`. A faixa passa sozinha e não segura nada. */
  const announce = (before: GameView | null, view: GameView, delay: number) => {
    if (!view.cueIsNew) return
    // Quem acabou de jogar está olhando: a faixa basta para dizer o que falta.
    // Na tela que todos veem, a faixa basta: quem chama é o aparelho de quem joga.
    const arriving =
      view.seat !== NOBODY && (before?.match !== view.match || !before.myTurn)
    // Em outra aba o relógio das animações para, e é justo quando o som faz falta.
    const ringsNow = arriving && document.hidden
    if (ringsNow) ring()
    timeline.after(pace(delay), () => {
      if (arriving && !ringsNow) ring()
      if (arriving) mat.flash('turn', [{ opacity: 0.9 }, { opacity: 0 }], 1200)
      const start = calm.matches ? '0 0' : '-1.5rem 0'
      timeline.play(
        parts.cue,
        [
          { opacity: 0, translate: start },
          { opacity: 1, translate: '0 0', offset: 0.12 },
          { opacity: 1, translate: '0 0', offset: 0.86 },
          { opacity: 0, translate: '0 0' },
        ],
        { duration: CUE_MS, easing: 'ease-out' },
      )
    })
  }

  /* Mesa inteira */

  /** Monta a mesa do zero: ao abrir a página, numa partida nova ou depois de perder jogadas. */
  const lay = (before: GameView | null, view: GameView) => {
    mat.clear()
    telling = false
    measureBoxes()
    tableIds = view.table.map(({ id }) => id)
    mat.release(view.table.map((card) => mat.create(card, onPlayed(card.id))))
    summon(view.enemy, 0)
    dealToHand(view.hand, ENTRANCE_MS)
    announce(before, view, ENTRANCE_MS + view.hand.length * DEAL_MS)
    // Espera a tela que contém a mesa ficar pronta para ouvir.
    if (view.status !== 'playing') timeline.after(ENTRANCE_MS, parts.onOver)
  }

  /** A mesma mesa, já pronta: serve para alcançar uma jogada que chegou cedo demais. */
  const catchUp = (view: GameView) => {
    mat.clear()
    tableIds = view.table.map(({ id }) => id)
    const enemy = mat.create(view.enemy.card, onThrone)
    enemy.el.classList.add('large')
    describe(view.enemy)
    mat.release([
      enemy,
      ...view.table.map((card) => mat.create(card, onPlayed(card.id))),
      ...view.hand.map((card) => mat.create(card, inHand(card.id))),
    ])
  }

  const play = (before: GameView, view: GameView) => {
    telling = true
    let at = 0
    for (const move of view.moves) {
      const gesture = gestureFor(move, before, view)
      if (!gesture) continue
      timeline.after(pace(at), gesture.run)
      at += gesture.lasts
    }
    announce(before, view, at)
    timeline.after(pace(at + TRAVEL_MS), () => {
      telling = false
      describe(view.enemy)
    })
  }

  return {
    mat,
    show: (view) => {
      const before = last
      const next = before?.match === view.match && view.step === before.step + 1
      if (before && next && telling) catchUp(before)
      last = view
      if (before && next) play(before, view)
      else if (before?.match !== view.match || before.step !== view.step)
        lay(before, view)
      arrangeHand()
      plate.strike = view.strike
    },
    measure: () => {
      measureBoxes()
      mat.settle()
    },
  }
}
