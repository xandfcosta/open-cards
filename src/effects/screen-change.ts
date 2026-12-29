import { calm } from './calm'

/** O que continua de uma tela na outra, como a criatura da capa que vira o verso das cartas. */
export interface SharedPiece {
  readonly from: string | Element
  readonly to: string
  /** A peça sai depressa e pousa devagar, para acompanhar o toque. */
  readonly quick?: boolean
}

const PIECE_MS = 600
const QUICK_MS = 440

/** O nome que o CSS usa para a peça. Só uma pode tê-lo de cada vez, e só durante a troca. */
const PIECE_NAME = 'emblem'

const pieceAt = (piece: string | Element) =>
  (typeof piece === 'string' ? document.querySelector(piece) : piece) as
    | HTMLElement
    | SVGElement
    | null

/** Dá o nome da troca à peça e diz onde ela está. */
const markPiece = (piece: string | Element): DOMRect | null => {
  const el = pieceAt(piece)
  const box = el?.getBoundingClientRect()
  if (!el || !box || box.width === 0 || box.height === 0) return null
  el.style.setProperty('view-transition-name', PIECE_NAME)
  return box
}

const unmarkPiece = (piece: string | Element) =>
  pieceAt(piece)?.style.removeProperty('view-transition-name')

/**
 * Troca de tela com view transition. `kind` escolhe a animação no CSS, por `html[data-change]`.
 * Só para trocas de tela: enquanto ela dura a página não recebe toques, e uma jogada não pode
 * esperar por isso.
 */
export const changeScreen = (
  kind: string,
  change: () => void | Promise<void>,
  piece?: SharedPiece,
): void => {
  if (!document.startViewTransition || calm.matches) {
    void change()
    return
  }
  const root = document.documentElement
  root.dataset.change = kind
  const before = piece ? markPiece(piece.from) : null
  let after: DOMRect | null = null
  const transition = document.startViewTransition(async () => {
    if (piece) unmarkPiece(piece.from)
    await change()
    if (piece) after = markPiece(piece.to)
  })
  transition.ready
    .then(() => {
      if (!before || !after) return
      // O navegador animaria a largura e a altura da peça, refazendo o layout a cada quadro. Aqui
      // ela já nasce no tamanho final, e só o transform se move.
      root.animate(
        {
          transform: [
            `translate(${before.x}px, ${before.y}px) scale(${before.width / after.width}, ${before.height / after.height})`,
            `translate(${after.x}px, ${after.y}px)`,
          ],
        },
        {
          duration: piece?.quick ? QUICK_MS : PIECE_MS,
          easing: piece?.quick
            ? 'cubic-bezier(.25, .8, .2, 1)'
            : 'cubic-bezier(.6, 0, .15, 1)',
          fill: 'both',
          pseudoElement: `::view-transition-group(${PIECE_NAME})`,
        },
      )
    })
    // Com a aba escondida o navegador pula a animação, e a troca acontece do mesmo jeito.
    .catch(() => {})
  void transition.finished.finally(() => {
    if (piece) unmarkPiece(piece.to)
    // Uma troca nova interrompe a anterior, e só a última pode limpar o tipo.
    if (root.dataset.change === kind) delete root.dataset.change
  })
}
