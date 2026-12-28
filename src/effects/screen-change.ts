import { calm } from './calm'

/** O que continua de uma tela na outra, como a criatura da capa que vira o verso das cartas. */
export interface SharedPiece {
  /** O `view-transition-name` que o CSS dá à peça durante a troca. */
  readonly name: string
  readonly from: string
  readonly to: string
}

const PIECE_MS = 600

const boxOf = (selector: string): DOMRect | null => {
  const box = document.querySelector(selector)?.getBoundingClientRect()
  return box && box.width > 0 && box.height > 0 ? box : null
}

/**
 * Troca de tela com view transition. `kind` escolhe a animação no CSS, por `html[data-change]`.
 * Só para trocas de tela: enquanto ela dura a página não recebe toques, e uma jogada não pode
 * esperar por isso.
 */
export const changeScreen = (
  kind: string,
  change: () => void,
  piece?: SharedPiece,
): void => {
  if (!document.startViewTransition || calm.matches) {
    change()
    return
  }
  const root = document.documentElement
  root.dataset.change = kind
  const before = piece ? boxOf(piece.from) : null
  const transition = document.startViewTransition(change)
  transition.ready
    .then(() => {
      const after = piece ? boxOf(piece.to) : null
      if (!piece || !before || !after) return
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
          duration: PIECE_MS,
          easing: 'cubic-bezier(.6, 0, .15, 1)',
          fill: 'both',
          pseudoElement: `::view-transition-group(${piece.name})`,
        },
      )
    })
    // Com a aba escondida o navegador pula a animação, e a troca acontece do mesmo jeito.
    .catch(() => {})
  void transition.finished.finally(() => {
    // Uma troca nova interrompe a anterior, e só a última pode limpar o tipo.
    if (root.dataset.change === kind) delete root.dataset.change
  })
}
