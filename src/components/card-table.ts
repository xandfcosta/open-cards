import { setupCardHelp } from '../effects/card-help'
import { unlockSoundOnGesture } from '../effects/sound'
import { type Sparks, startSparks } from '../effects/sparks'
import { startPeeking, stopPeeking } from '../vendor/datastar-rocket.js'
import type { CardMat } from './card-mat'
import type { CardHelp, CardTipElement } from './card-tip'
import { findPart } from './game-screen'
import { type Moment, stepTo } from './match-step'

/** O que toda mesa desenha, seja qual for o jogo. */
export interface TableParts {
  /** O que treme com um golpe. */
  readonly board: HTMLElement
  readonly cards: HTMLElement
  readonly effects: HTMLElement
  readonly sparks: Sparks
}

export const findTableParts = (host: HTMLElement): TableParts => ({
  board: findPart(host, '.board'),
  cards: findPart(host, '.cards'),
  effects: findPart(host, '.effects'),
  sparks: startSparks(findPart<HTMLCanvasElement>(host, 'canvas')),
})

/** O que a mesa usa do componente Rocket em que ela mora. */
export interface TableContext {
  readonly host: HTMLElement
  readonly props: { readonly view: unknown; readonly paused: boolean }
  observeProps(update: () => void, ...names: ('view' | 'paused')[]): unknown
  cleanup(stop: () => void): void
}

export interface CardTableSetup<Card, View> {
  readonly context: TableContext
  readonly sparks: Sparks
  readonly stage: { readonly mat: CardMat<Card>; measure(): void }
  /** O que muda de tamanho sem que a mesa mude. */
  readonly resizable?: readonly HTMLElement[]
  /** `null` quando não há o que dizer da carta. */
  explain(card: Card, view: View): CardHelp | null
  /** Leva a view à tela. */
  show(view: View): void
}

/**
 * As propriedades chegam dentro do efeito de quem desenha a mesa. O que ela lê ao se atualizar não
 * pode virar dependência desse efeito, ou ele se repetiria sem fim.
 */
export const untracked = (update: () => void) => () => {
  startPeeking()
  try {
    update()
  } finally {
    stopPeeking()
  }
}

/**
 * Liga a mesa de um jogo ao componente dela, do primeiro desenho à saída: a view, a pausa, a
 * explicação das cartas, o tamanho e o som.
 */
export const setupCardTable = <
  Card extends { readonly id: string },
  View extends Moment,
>({
  context: { host, props, observeProps, cleanup },
  sparks,
  stage,
  resizable = [],
  explain,
  show,
}: CardTableSetup<Card, View>): void => {
  const { mat } = stage
  let shown: View | null = null
  const help = setupCardHelp({
    mat,
    host,
    tip: findPart<CardTipElement>(host, 'card-tip'),
    explain: (card) => shown && explain(card, shown),
  })

  const update = () => {
    const view = props.view as View
    // Antes da primeira view, a propriedade é um objeto vazio.
    if (view.match === undefined) return
    const step = stepTo(shown, view)
    shown = view
    show(view)
    if (step === 'same') help.refresh()
    else help.hide()
  }
  observeProps(untracked(update), 'view')
  observeProps(
    () => (props.paused ? mat.timeline.pause() : mat.timeline.resume()),
    'paused',
  )
  update()

  const resizing = new ResizeObserver(() => stage.measure())
  for (const el of [host, ...resizable]) resizing.observe(el)
  const lockSound = unlockSoundOnGesture()
  cleanup(() => {
    resizing.disconnect()
    lockSound()
    help.stop()
    mat.clear()
    sparks.stop()
  })
}
