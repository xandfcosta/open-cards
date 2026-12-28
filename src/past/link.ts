const KEY = 'match'
const LIST = /^#(scoundrel|regicide)-matches$/

type GameId = 'scoundrel' | 'regicide'

export const linkToMatch = (id: string): string =>
  `#${new URLSearchParams({ [KEY]: id })}`

export const matchIn = (hash: string): string | null =>
  new URLSearchParams(hash.replace(/^#/, '')).get(KEY) || null

/** O histórico de um jogo. */
export const linkToMatches = (game: string): string => `#${game}-matches`

export const matchesIn = (hash: string): GameId | null =>
  (LIST.exec(hash)?.[1] as GameId | undefined) ?? null
