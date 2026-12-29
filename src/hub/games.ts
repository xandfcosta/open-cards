import { soloMatches } from '../regicide/solo-matches'
import { forgetTable, loadTable } from '../regicide/table-session'
import { scoundrelMatches } from '../scoundrel/matches'
import { rememberGame } from './last-game'
import { type GameEntry, toHub } from './view'

/** Como largar o que está guardado, pelo endereço que o link abre. */
const restartAt: Record<string, () => unknown> = {
  '#scoundrel': () => scoundrelMatches().restart(),
  '#regicide': () => soloMatches().restart(),
  '#regicide-table': forgetTable,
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
  const link = game.links[index]
  if (link?.restarts) restartAt[link.href]?.()
}
