import type { GameEntry } from './view'

type GameId = GameEntry['id']

/** O jogo que a pessoa estava vendo. Vale enquanto a página não recarrega. */
let last: GameId | null = null

export const rememberGame = (id: GameId): void => {
  last = id
}

export const lastGame = (): GameId | null => last
