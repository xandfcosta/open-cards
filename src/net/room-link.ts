/** `watch` assiste a uma transmissão; `join` senta a uma mesa. */
export type RoomLink = 'watch' | 'join'

/** A sala vai depois do `#`, então o navegador nunca a envia ao servidor do site. */
export const linkTo = (page: string, kind: RoomLink, roomId: string): string => {
  const url = new URL(page)
  url.hash = new URLSearchParams({ [kind]: roomId }).toString()
  return url.href
}

export const roomIn = (hash: string, kind: RoomLink): string | null =>
  new URLSearchParams(hash.replace(/^#/, '')).get(kind) || null
