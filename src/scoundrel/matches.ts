import { keepSolo } from '../match-archive'
import { savedMatches } from '../saved-match'
import { rules } from './engine'

/** A partida deste navegador. O hub e a tela do jogo precisam abrir a mesma. */
export const scoundrelMatches = () =>
  savedMatches('scoundrel:match', rules, localStorage, keepSolo('scoundrel'))
