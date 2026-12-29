import type { GuestStatus } from '../net/table-room'
import { MAX_PLAYERS, type Phase } from './engine'
import type { SeatState } from './seat'
import type { TablePlayer, TableRejection } from './table'
import { countCards } from './view'

const CUES: Record<Phase, string> = {
  play: 'Sua vez',
  suffer: 'Defenda-se',
  'choose-next': 'Escolha quem joga',
}

export interface PlayerView {
  readonly seat: number
  readonly name: string
  readonly cards: string
  readonly note: string
  readonly current: boolean
}

export const lobbyPlayers = (
  players: readonly TablePlayer[],
  seat: number,
): PlayerView[] =>
  players.map(({ name, online }, index) => ({
    seat: index,
    name: index === seat ? `${name} (você)` : name,
    cards: '',
    note: online ? '' : 'Saiu',
    current: false,
  }))

export interface SeatView {
  /** Vazio quando o lugar está livre. */
  readonly name: string
  readonly note: string
}

/** Os quatro lugares da mesa, ocupados ou não. */
export const lobbySeats = (players: readonly PlayerView[]): SeatView[] =>
  Array.from({ length: MAX_PLAYERS }, (_, seat) => ({
    name: players[seat]?.name ?? '',
    note: players[seat]?.note ?? '',
  }))

export const matchPlayers = (
  players: readonly TablePlayer[],
  { seat, status, current, players: seats }: SeatState,
): PlayerView[] =>
  lobbyPlayers(players, seat).map((player) => {
    const isCurrent = status === 'playing' && player.seat === current
    return {
      ...player,
      name: player.seat === seat ? 'Você' : player.name,
      cards: countCards(seats[player.seat]?.cardCount ?? 0),
      note: player.note || (isCurrent ? 'Na vez' : ''),
      current: isCurrent,
    }
  })

/** O que a partida espera deste jogador agora, em poucas palavras. Vazio fora da vez dele. */
export const cueOf = ({ status, seat, current, phase }: SeatState): string => {
  if (status !== 'playing' || seat !== current) return ''
  return CUES[phase]
}

export const STATUS_TEXT: Record<GuestStatus, string> = {
  searching: 'Procurando a mesa. Confirme que quem a criou está com ela aberta.',
  live: '',
  'host-away': 'Quem criou a mesa saiu. A partida continua quando a pessoa voltar.',
  blocked: 'A rede bloqueou a conexão direta com a mesa. Tente outra rede.',
  unreachable: 'Sem acesso aos servidores de encontro. Verifique a internet.',
  'own-table':
    'Esta mesa é sua. Envie o link a outra pessoa e jogue por “Regicide com amigos”.',
}

export const REFUSAL_TEXT: Record<TableRejection | 'no-answer', string> = {
  'game-over': 'A partida já terminou.',
  'not-your-turn': 'Ainda não é a sua vez.',
  'wrong-phase': 'Essa jogada não cabe agora.',
  'card-not-in-hand': 'Essa carta não está mais na sua mão.',
  'invalid-play': 'Essas cartas não podem ser jogadas juntas.',
  'cannot-yield': 'Todos os outros já passaram. Você precisa jogar.',
  'damage-not-covered': 'As cartas escolhidas não cobrem o ataque.',
  'no-such-player': 'Esse jogador não está na mesa.',
  'no-jester-left': 'Não há Coringa para virar.',
  malformed: 'A mesa não entendeu o pedido. Recarregue a página.',
  'not-seated': 'Você não está nesta mesa.',
  'invalid-name': 'Escreva um nome de até 20 letras.',
  'name-taken': 'Já há alguém com esse nome. Escolha outro.',
  'table-full': 'A mesa já tem quatro jogadores.',
  'already-started': 'A partida já começou.',
  'not-started': 'A partida ainda não começou.',
  'host-only': 'Só quem criou a mesa pode fazer isso.',
  'too-few-players': 'É preciso ao menos mais uma pessoa na mesa.',
  'no-answer': 'A mesa não respondeu. Tente de novo.',
}
