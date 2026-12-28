import type { TaggedLiteral } from '../vendor/datastar-rocket.js'

/** Um desenho em SVG. As cores vêm do CSS de quem o usa. */
export type Artwork = (html: TaggedLiteral) => DocumentFragment

const artworks = new Map<string, Artwork>()

/** Cada jogo registra os próprios desenhos; as peças da mesa só conhecem o nome deles. */
export const registerArtwork = (drawings: Readonly<Record<string, Artwork>>): void => {
  for (const [name, artwork] of Object.entries(drawings)) artworks.set(name, artwork)
}

export const drawArtwork = (
  html: TaggedLiteral,
  name: string,
): DocumentFragment | string => artworks.get(name)?.(html) ?? ''
