import { linkToDetails } from '../past/link'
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
  /** Larga uma partida no meio, então pede um segundo toque. */
  readonly givesUp?: boolean
  /** Quanto da partida que ele continua já passou, de 0 a 1. Só existe quando dá para medir. */
  readonly done?: number
}

export interface GameEntry {
  readonly id: 'scoundrel' | 'regicide'
  readonly players: string
  readonly pitch: string
  /** Vazio quando não há partida a continuar. */
  readonly progress: string
  /** O primeiro é o principal: continua o que ficou pela metade, se houver. */
  readonly links: readonly GameLink[]
  /** O endereço das regras. */
  readonly rules: string
  /** A página do jogo no catálogo. */
  readonly details: string
}

const link = (label: string, href: string, restarts = false): GameLink => ({
  label,
  href,
  restarts,
})

const resume = (label: string, href: string, done: number): GameLink => ({
  ...link(label, href),
  done,
})

/** Cartas da masmorra inteira. */
const DUNGEON = 44

const scoundrelEntry = (saved: Scoundrel | null): GameEntry => {
  const playing = saved?.status === 'playing' ? saved : null
  const left = playing
    ? playing.dungeon.length + playing.room.filter((card) => card !== null).length
    : 0
  return {
    id: 'scoundrel',
    players: '1 jogador',
    pitch:
      'Uma masmorra, vinte de vida e nenhuma saída fácil. Enfrente, equipe ou fuja: cada sala cobra uma escolha.',
    progress: playing
      ? `Você parou com ${playing.health} de vida, e ${left === 1 ? 'falta 1 carta' : `faltam ${left} cartas`}.`
      : '',
    rules: '#scoundrel-rules',
    details: linkToDetails('scoundrel'),
    links: playing
      ? [
          resume('Continuar', '#scoundrel', 1 - left / DUNGEON),
          { ...link('Nova partida', '#scoundrel', true), givesUp: true },
        ]
      : [link('Jogar', '#scoundrel', true)],
  }
}

/** Nobres do castelo inteiro: quatro valetes, quatro damas e quatro reis. */
const NOBLES = 12

const regicideProgress = (playing: Regicide | null, table: boolean): string => {
  if (table) return 'Sua mesa com amigos está guardada.'
  return playing
    ? `Sua partida sozinho parou no nobre ${NOBLES - playing.castle.length} de ${NOBLES}.`
    : ''
}

const regicideEntry = (saved: Regicide | null, table: boolean): GameEntry => {
  const playing = saved?.status === 'playing' ? saved : null
  const withFriends = link(table ? 'Voltar à mesa' : 'Chamar amigos', '#regicide-table')
  const alone = playing
    ? resume(
        'Continuar sozinho',
        '#regicide',
        (NOBLES - playing.castle.length - 1) / NOBLES,
      )
    : link('Jogar sozinho', '#regicide', true)
  return {
    id: 'regicide',
    players: '1 a 4 jogadores',
    pitch: 'Doze nobres corrompidos. Derrubem todos, ou ninguém sai vivo.',
    progress: regicideProgress(playing, table),
    rules: '#regicide-rules',
    details: linkToDetails('regicide'),
    links: playing && !table ? [alone, withFriends] : [withFriends, alone],
  }
}

export const toHub = ({ scoundrel, regicide, table }: Saved): readonly GameEntry[] => [
  scoundrelEntry(scoundrel),
  regicideEntry(regicide, table),
]

/** O destaque do hub: o jogo que a pessoa estava vendo ou, ao chegar, o que ela deixou pela metade. */
export const firstChoice = (
  entries: readonly GameEntry[],
  last: GameEntry['id'] | null = null,
): GameEntry | undefined =>
  entries.find(({ id }) => id === last) ??
  entries.find(({ progress }) => progress !== '') ??
  entries[0]
