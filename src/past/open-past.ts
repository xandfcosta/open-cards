import type { Journal } from '../journal'
import type { PastMatch } from '../match-archive'
import type { GameEvent as RegicideEvent } from '../regicide/engine'
import { pastRegicide } from '../regicide/past-game'
import type { GameEvent as ScoundrelEvent } from '../scoundrel/engine'
import { pastScoundrel } from '../scoundrel/past-game'
import type { PastGame } from './past-game'

/** Refaz a partida guardada. Lança erro se o diário não puder ser lido. */
export const openPast = ({ game, journal, players, seat }: PastMatch): PastGame => {
  switch (game) {
    case 'scoundrel':
      return pastScoundrel(journal as Journal<ScoundrelEvent>)
    case 'regicide':
      return pastRegicide(journal as Journal<RegicideEvent>, players, seat)
    default:
      throw new Error(`Jogo desconhecido: ${game}`)
  }
}
