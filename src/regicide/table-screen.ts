import type { Journal } from '../journal'
import type { GameEvent } from './engine'
import { NOBODY, type SeatMatch, type SeatState } from './seat'
import { toggleCard } from './selection'
import type { Leadership, TablePlayer, TableUpdate } from './table'
import { closedText, cueOf } from './table-view'

const RESTARTED = 'Quem lidera a mesa desistiu da partida e começou outra.'

/** O que a tela de uma pessoa mostra da mesa, até onde ela já soube. */
export interface TableScreen extends Leadership {
  /** `waiting`: a mesa ainda não mandou nada. */
  readonly stage: 'waiting' | TableUpdate['stage']
  readonly couch: boolean
  readonly lobby: Extract<TableUpdate, { stage: 'lobby' }> | null
  readonly closedText: string
  readonly match: SeatMatch | null
  readonly players: readonly TablePlayer[]
  /** A partida inteira, que só se recebe depois do fim. */
  readonly journal: Journal<GameEvent> | null
  /** As cartas escolhidas para a próxima jogada. */
  readonly selected: readonly string[]
  /** O que a partida espera agora, e se é hora de chamar a atenção para isso. */
  readonly cue: string
  readonly cueIsNew: boolean
  readonly notice: string
}

const OUT_OF_MATCH = {
  lobby: null,
  match: null,
  players: [],
  journal: null,
  selected: [],
  cue: '',
  cueIsNew: false,
} as const

export const BLANK_SCREEN: TableScreen = {
  ...OUT_OF_MATCH,
  stage: 'waiting',
  couch: false,
  leads: false,
  leader: '',
  closedText: '',
  notice: '',
}

const wasAbandoned = ({ entries }: SeatMatch): boolean =>
  entries.at(-1)?.some(({ type }) => type === 'game-abandoned') ?? false

const cueFor = (state: SeatState, players: readonly TablePlayer[]) =>
  cueOf(
    state,
    players.map(({ name }) => name),
  )

const enterMatch = (
  screen: TableScreen,
  { match, players, leads, journal }: Extract<TableUpdate, { stage: 'playing' }>,
): TableScreen => {
  const before = screen.match
  const same = before?.id === match.id
  const cue = cueFor(match.state, players)
  const next = {
    ...screen,
    stage: 'playing',
    lobby: null,
    match,
    players,
    journal: journal ?? null,
    cue,
  } as const
  // Alguém pode só ter saído ou voltado: a escolha em andamento continua.
  if (same && before.entries.length === match.entries.length) return next
  const interrupted = before !== null && !same && before.state.status === 'playing'
  return {
    ...next,
    selected: [],
    notice: interrupted && !leads ? RESTARTED : '',
    // Se a página acabou de abrir no meio da partida, o aviso já tinha sido dado.
    cueIsNew: screen.stage !== 'waiting' && cue !== '' && !(same && cue === screen.cue),
  }
}

const leaveMatch = (screen: TableScreen): TableScreen => ({
  ...screen,
  ...OUT_OF_MATCH,
  notice: screen.match ? '' : screen.notice,
})

/** A tela depois do que a mesa mandou. */
export const followTable = (screen: TableScreen, update: TableUpdate): TableScreen => {
  if (update.stage === 'closed')
    return { ...leaveMatch(screen), stage: 'closed', closedText: closedText(update) }
  const { couch, leads, leader } = update
  const led = { ...screen, couch, leads, leader }
  if (update.stage === 'lobby')
    return { ...leaveMatch(led), stage: 'lobby', lobby: update }
  // A partida largada só vai para o histórico: a próxima chega logo atrás.
  return wasAbandoned(update.match) ? led : enterMatch(led, update)
}

/** Se a partida na tela deu lugar a outra, ou à sala de espera: isso se vê como troca de tela. */
export const isRenewed = (before: TableScreen, after: TableScreen): boolean =>
  before.match !== null && before.match.id !== after.match?.id

/** Escolhe ou larga uma carta da mão. */
export const chooseCard = (screen: TableScreen, cardId: string): TableScreen =>
  screen.match
    ? {
        ...screen,
        notice: '',
        selected: toggleCard(screen.match.state, screen.selected, cardId),
      }
    : screen

/** O título da página: quem está em outra aba vê por ele que é a sua vez. */
export const titleOf = ({ cue, match }: TableScreen, name: string): string =>
  cue && match?.state.seat !== NOBODY ? `${cue} | ${name}` : name
