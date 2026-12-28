import type { Point } from '../effects/sparks'

export interface Box extends Point {
  readonly width: number
  readonly height: number
}

type Size = Pick<Box, 'width' | 'height'>

const GAP = 10
/** Pula o botão no pé da carta de cima. */
const FAR_GAP = 64
const MARGIN = 8

const clamp = (value: number, size: number, limit: number): number =>
  Math.max(MARGIN, Math.min(value, limit - size - MARGIN))

const overlap = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))

/** Tapar a carta explicada é pior que tapar um botão. */
const CARD_WEIGHT = 10

/**
 * Onde pôr a explicação de uma carta: ao lado dela, dentro da tela e por cima do mínimo de botões.
 * No empate vale a ordem: em cima, à direita, à esquerda, embaixo, bem acima. O dedo costuma vir de baixo.
 */
export const placeTip = (
  card: Box,
  tip: Size,
  screen: Size,
  buttons: readonly Box[],
): Point => {
  const middleX = card.x + (card.width - tip.width) / 2
  const middleY = card.y + (card.height - tip.height) / 2
  const places = [
    { x: middleX, y: card.y - tip.height - GAP },
    { x: card.x + card.width + GAP, y: middleY },
    { x: card.x - tip.width - GAP, y: middleY },
    { x: middleX, y: card.y + card.height + GAP },
    { x: middleX, y: card.y - tip.height - FAR_GAP },
  ].map(({ x, y }) => ({
    x: clamp(x, tip.width, screen.width),
    y: clamp(y, tip.height, screen.height),
  }))
  const cost = (place: Point): number => {
    const box = { ...place, ...tip }
    return buttons.reduce(
      (sum, button) => sum + overlap(box, button),
      overlap(box, card) * CARD_WEIGHT,
    )
  }
  return places.reduce((best, place) => (cost(place) < cost(best) ? place : best))
}
