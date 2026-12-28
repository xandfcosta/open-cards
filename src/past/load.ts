import { type PastMatch, pastMatches } from '../match-archive'
import { soloMatches } from '../regicide/solo-matches'
import { scoundrelMatches } from '../scoundrel/matches'

/** Todas as partidas deste navegador, da mais recente à mais antiga. */
export const loadMatches = async (): Promise<PastMatch[]> => {
  // As de antes do histórico existir estão só no lugar da partida atual.
  await Promise.all([scoundrelMatches().keep(), soloMatches().keep()])
  return pastMatches()
}
