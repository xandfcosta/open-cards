const KEY = 'match'
const DETAILS = /^#(scoundrel|regicide)-details$/

type GameId = 'scoundrel' | 'regicide'

export const linkToMatch = (id: string): string =>
  `#${new URLSearchParams({ [KEY]: id })}`

export const matchIn = (hash: string): string | null =>
  new URLSearchParams(hash.replace(/^#/, '')).get(KEY) || null

/** A página de um jogo no catálogo, onde fica o histórico dele. */
export const linkToDetails = (game: string): string => `#${game}-details`

export const detailsIn = (hash: string): GameId | null =>
  (DETAILS.exec(hash)?.[1] as GameId | undefined) ?? null
