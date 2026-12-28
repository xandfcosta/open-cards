import { linkToMatches } from '../past/link'
import type { GameState as Regicide } from '../regicide/engine'
import type { GameState as Scoundrel } from '../scoundrel/engine'

/** O que este navegador tem guardado de cada jogo. */
export interface Saved {
  readonly scoundrel: Scoundrel | null
  readonly regicide: Regicide | null
  /** Existe uma mesa de Regicide conduzida por este navegador. */
  readonly table: boolean
}

export interface GameLink {
  readonly label: string
  readonly href: string
  /** Troca a partida guardada por outra antes de abrir o jogo. */
  readonly restarts: boolean
}

export interface GameEntry {
  readonly id: 'scoundrel' | 'regicide'
  readonly players: string
  readonly pitch: string
  /** Vazio quando não há partida a continuar. */
  readonly progress: string
  readonly links: readonly GameLink[]
  /** O endereço das regras. */
  readonly rules: string
  /** O endereço do histórico. */
  readonly matches: string
}

const link = (label: string, href: string, restarts = false): GameLink => ({
  label,
  href,
  restarts,
})

const scoundrelEntry = (saved: Scoundrel | null): GameEntry => {
  const playing = saved?.status === 'playing' ? saved : null
  const left = playing
    ? playing.dungeon.length + playing.room.filter((card) => card !== null).length
    : 0
  return {
    id: 'scoundrel',
    players: '1 jogador',
    pitch: 'Uma masmorra, vinte de vida e nenhuma saída fácil.',
    progress: playing
      ? `Você parou com ${playing.health} de vida, e ${left === 1 ? 'falta 1 carta' : `faltam ${left} cartas`}.`
      : '',
    rules: '#scoundrel-rules',
    matches: linkToMatches('scoundrel'),
    links: playing
      ? [link('Continuar', '#scoundrel'), link('Nova partida', '#scoundrel', true)]
      : [link('Jogar', '#scoundrel', true)],
  }
}

/** Nobres do castelo inteiro: quatro valetes, quatro damas e quatro reis. */
const NOBLES = 12

const regicideEntry = (saved: Regicide | null, table: boolean): GameEntry => {
  const playing = saved?.status === 'playing' ? saved : null
  return {
    id: 'regicide',
    players: '1 a 4 jogadores',
    pitch: 'Doze nobres corrompidos. Derrubem todos, ou ninguém sai vivo.',
    progress: playing
      ? `Sua partida sozinho parou no nobre ${NOBLES - playing.castle.length} de ${NOBLES}.`
      : '',
    rules: '#regicide-rules',
    matches: linkToMatches('regicide'),
    links: [
      link(table ? 'Voltar à mesa' : 'Chamar amigos', '#regicide-table'),
      link(playing ? 'Continuar sozinho' : 'Jogar sozinho', '#regicide', !playing),
    ],
  }
}

export const toHub = ({ scoundrel, regicide, table }: Saved): readonly GameEntry[] => [
  scoundrelEntry(scoundrel),
  regicideEntry(regicide, table),
]

/** O hub abre no jogo que a pessoa estava vendo ou, ao chegar, no que ela deixou pela metade. */
export const firstChoice = (
  entries: readonly GameEntry[],
  last: GameEntry['id'] | null = null,
): GameEntry | undefined =>
  entries.find(({ id }) => id === last) ??
  entries.find(({ progress }) => progress !== '') ??
  entries[0]
