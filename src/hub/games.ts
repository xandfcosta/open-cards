import { soloMatches } from '../regicide/solo-matches'
import { loadTable } from '../regicide/table-session'
import { scoundrelMatches } from '../scoundrel/matches'
import { rememberGame } from './last-game'
import { type GameEntry, toHub } from './view'

const restartMatch: Record<GameEntry['id'], () => unknown> = {
  scoundrel: () => scoundrelMatches().restart(),
  regicide: () => soloMatches().restart(),
}

/** Os jogos do catálogo, com o que este navegador guardou de cada um. */
export const loadGames = (): readonly GameEntry[] =>
  toHub({
    scoundrel: scoundrelMatches().saved()?.state ?? null,
    regicide: soloMatches().saved()?.state ?? null,
    table: loadTable() !== null,
  })

/** Roda antes de o link abrir o jogo, que então encontra a partida nova. */
export const followLink = (game: GameEntry, index: number): void => {
  // Quem sai do jogo volta ao hub com ele em destaque.
  rememberGame(game.id)
  if (game.links[index]?.restarts) restartMatch[game.id]()
}
