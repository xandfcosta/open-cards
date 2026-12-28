import { keepSolo } from '../match-archive'
import { savedMatches } from '../saved-match'
import { rulesFor } from './engine'

/** A partida solo deste navegador. O hub e a tela do jogo precisam abrir a mesma. */
export const soloMatches = () =>
  savedMatches('regicide:solo-match', rulesFor(1), localStorage, keepSolo('regicide'))
