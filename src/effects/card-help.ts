import type { CardMat, Piece } from '../components/card-mat'
import type { CardHelp, CardTipElement } from '../components/card-tip'
import { placeTip } from '../components/tip-place'
import { DRAG_DISTANCE } from './drag'
import type { Point } from './sparks'

export interface CardHelpSetup<Card> {
  readonly mat: CardMat<Card>
  /** A mesa inteira: há cartas que não respondem a toque, e mesmo assim se explicam. */
  readonly host: HTMLElement
  readonly tip: CardTipElement
  /** `null` quando não há o que dizer da carta. */
  explain(card: Card): CardHelp | null
}

export interface CardHelper {
  /** A mesa mudou de jogada: o que estava escrito já não vale. */
  hide(): void
  /** A mesma jogada, com outra escolha: reescreve o que estiver aberto. */
  refresh(): void
  stop(): void
}

/** Tempo parado na carta. Menos que isso é só passagem, ou um toque para jogar. */
const WAIT_MS = 450

const pointOf = ({ clientX, clientY }: PointerEvent): Point => ({
  x: clientX,
  y: clientY,
})

/** Um botão que não é de carta, como o do menu: ali o gesto não é para a carta de baixo. */
const isControl = (target: EventTarget | null): boolean =>
  target instanceof Element &&
  target.closest('button') !== null &&
  target.closest('table-card') === null

/**
 * Explica as cartas sem gastar um toque: parar o mouse, segurar o dedo ou focar pelo teclado. Carta
 * que não se joga também responde a um toque simples.
 */
export const setupCardHelp = <Card extends { readonly id: string }>({
  mat,
  host,
  tip,
  explain,
}: CardHelpSetup<Card>): CardHelper => {
  const listening = new AbortController()
  const { signal } = listening
  /** A carta em que se está parado, e a que está explicada agora. */
  let aimed: Piece<Card> | null = null
  let shown: Piece<Card> | null = null
  let described: Element | null = null
  let waiting = 0
  let press: { readonly start: Point; readonly wasShown: Piece<Card> | null } | null =
    null
  /** O dedo abriu a explicação, então o clique que vem ao soltar não joga a carta. */
  let ignoreClick = false

  const write = (piece: Piece<Card>): boolean => {
    const help = piece.el.hasAttribute('face-down') ? null : explain(piece.card)
    if (!help) return false
    tip.heading = help.title
    tip.lines = help.lines
    return true
  }

  const place = (piece: Piece<Card>) => {
    const buttons = [...host.querySelectorAll('button:enabled')]
      .filter((button) => {
        const card = button.closest('table-card')
        return !card || (card !== piece.el && card.classList.contains('playable'))
      })
      .map((button) => button.getBoundingClientRect())
    const { offsetWidth: width, offsetHeight: height } = tip
    const { x, y } = placeTip(
      mat.frameOf(piece),
      { width, height },
      { width: host.clientWidth, height: host.clientHeight },
      buttons,
    )
    tip.style.translate = `${Math.round(x)}px ${Math.round(y)}px`
  }

  const hide = () => {
    clearTimeout(waiting)
    tip.classList.remove('open')
    shown = null
  }

  const show = (piece: Piece<Card>) => {
    if (!write(piece)) return
    shown = piece
    // O texto novo só tem tamanho no próximo quadro.
    requestAnimationFrame(() => {
      if (shown !== piece) return
      place(piece)
      tip.classList.add('open')
    })
  }

  const aim = (piece: Piece<Card> | null) => {
    if (piece === aimed) return
    hide()
    aimed = piece
    if (piece) waiting = setTimeout(() => show(piece), WAIT_MS)
  }

  const undescribe = () => {
    described?.removeAttribute('aria-describedby')
    described = null
  }

  const onDown = (event: PointerEvent) => {
    const wasShown = shown
    hide()
    ignoreClick = false
    press = null
    if (event.pointerType === 'mouse' || !event.isPrimary || isControl(event.target))
      return
    press = { start: pointOf(event), wasShown }
    aimed = mat.pieceUnder(press.start)
    const piece = aimed
    if (!piece) return
    waiting = setTimeout(() => {
      ignoreClick = true
      navigator.vibrate?.(8)
      show(piece)
    }, WAIT_MS)
  }

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') {
      if (event.buttons !== 0) hide()
      else aim(isControl(event.target) ? null : mat.pieceUnder(pointOf(event)))
      return
    }
    if (!press) return
    const { x, y } = press.start
    if (Math.hypot(event.clientX - x, event.clientY - y) < DRAG_DISTANCE) return
    press = null
    hide()
  }

  const onUp = ({ type }: PointerEvent) => {
    if (!press) return
    const { wasShown } = press
    press = null
    clearTimeout(waiting)
    const isTap = type === 'pointerup' && !ignoreClick
    // Um segundo toque na mesma carta fecha a explicação.
    if (isTap && aimed && aimed !== wasShown && !mat.isPlayable(aimed)) show(aimed)
  }

  const onClick = (event: MouseEvent) => {
    // Sem `detail`, o clique veio do teclado.
    if (!ignoreClick || event.detail === 0) return
    ignoreClick = false
    event.preventDefault()
    event.stopPropagation()
  }

  const onFocus = ({ target }: FocusEvent) => {
    if (!(target instanceof Element) || !target.matches(':focus-visible')) return
    const el = target.closest('table-card')
    const piece = [...mat.pieces.values()].find((other) => other.el === el)
    if (!piece) return
    aim(piece)
    // Escrito já, para o leitor de tela ler junto com o nome da carta.
    if (!write(piece)) return
    undescribe()
    target.setAttribute('aria-describedby', tip.id)
    described = target
  }

  host.addEventListener('pointerdown', onDown, { signal })
  host.addEventListener('pointermove', onMove, { signal })
  host.addEventListener(
    'pointerleave',
    ({ pointerType }) => {
      // Soltar o dedo também é sair da mesa, e a explicação fica para ser lida.
      if (pointerType === 'mouse') aim(null)
    },
    { signal },
  )
  addEventListener('pointerup', onUp, { signal })
  addEventListener('pointercancel', onUp, { signal })
  host.addEventListener('click', onClick, { signal, capture: true })
  host.addEventListener('focusin', onFocus, { signal })
  host.addEventListener(
    'focusout',
    () => {
      // Um toque também tira o foco de onde estava, e não pode fechar o que ele abriu.
      if (!described) return
      undescribe()
      aim(null)
    },
    { signal },
  )
  addEventListener(
    'keydown',
    ({ key }) => {
      if (key === 'Escape') hide()
    },
    { signal },
  )
  // Segurar o dedo abriria o menu do navegador por cima da explicação.
  host.addEventListener(
    'contextmenu',
    (event) => {
      if (press) event.preventDefault()
    },
    { signal },
  )

  return {
    hide,
    refresh: () => {
      if (!shown) return
      if (mat.pieces.get(shown.card.id) === shown) show(shown)
      else hide()
    },
    stop: () => {
      hide()
      listening.abort()
    },
  }
}
