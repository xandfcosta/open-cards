import type { Connection, Connections, Path } from '../net/connection'
import { MAX_PLAYERS, type Phase } from './engine'
import { NOBODY, type SeatState } from './seat'
import {
  type Leadership,
  MIN_PLAYERS,
  type TablePlayer,
  type TableRejection,
  type TableUpdate,
} from './table'
import type { SessionStatus } from './table-session'
import { countCards, nameAt } from './view'

const CUES: Record<Phase, string> = {
  play: 'Sua vez',
  suffer: 'Defenda-se',
  'choose-next': 'Escolha quem joga',
}

/** O mesmo aviso, para a tela que todos veem. */
const CUES_ABOUT: Record<Phase, (name: string) => string> = {
  play: (name) => `Vez de ${name}`,
  suffer: (name) => `${name}, defenda-se`,
  'choose-next': (name) => `${name} escolhe quem joga`,
}

/** A ligação de quem está sentado com a mesa. `bot`: a pessoa saiu, e ele joga por ela. */
export type Link = 'online' | 'away' | 'bot'

const linkOf = ({ online, bot }: TablePlayer): Link => {
  if (bot) return 'bot'
  return online ? 'online' : 'away'
}

/** Para quem não vê o sinal. */
const LINK_TEXT: Record<Link, string> = {
  online: 'Conectado',
  away: 'Sem conexão',
  bot: 'Um bot joga no lugar',
}

/** Com quatro na mesa, cabem poucas letras no celular. */
const LINK_NOTE: Record<Link, string> = { online: '', away: 'Caiu', bot: 'Bot' }

/** O que se diz do caminho. Não dá para saber se a rede local é Wi-Fi ou cabo. */
const PATH_NAME: Record<Path, string> = {
  local: 'LAN',
  internet: 'Internet',
  unknown: '',
}

/** Como cada jogador se liga à mesa. */
export interface Links {
  readonly connections: Connections
  /** Quem joga e também conduz a mesa. Vazio no modo sofá: a TV não tem card. */
  readonly hostName: string
}

const NO_LINKS: Links = { connections: new Map(), hostName: '' }

/**
 * A ligação medida de um jogador. Tudo vazio quando não há medida. `host`: é com ele que os outros se
 * ligam, então não há o que medir.
 */
export interface PingView {
  readonly path: Path | 'host'
  readonly pathName: string
  readonly ping: string
}

const NO_PING: PingView = { path: 'unknown', pathName: '', ping: '' }
const HOST_MARK: PingView = { path: 'host', pathName: 'Anfitrião', ping: '' }

const pingOf = (connection: Connection | undefined): PingView => {
  if (!connection) return NO_PING
  const { path, ms } = connection
  return { path, pathName: PATH_NAME[path], ping: `${Math.max(1, Math.round(ms))} ms` }
}

const linkTextOf = (link: Link, { path, pathName, ping }: PingView): string => {
  if (path === 'host') return `${LINK_TEXT[link]}, ${pathName.toLowerCase()}`
  const by = pathName && ` por ${pathName}`
  return `${LINK_TEXT[link]}${by}${ping && `, ${ping}`}`
}

export interface PlayerView extends PingView {
  readonly seat: number
  readonly name: string
  readonly you: boolean
  readonly cards: string
  readonly link: Link
  /** A ligação em palavras, para quem não vê o sinal. */
  readonly linkText: string
  readonly note: string
  readonly current: boolean
}

export const lobbyPlayers = (
  players: readonly TablePlayer[],
  seat: number,
  { connections, hostName }: Links = NO_LINKS,
): PlayerView[] => {
  const pingFor = (name: string) =>
    name === hostName ? HOST_MARK : pingOf(connections.get(name))
  return players.map((player, index) => {
    const link = linkOf(player)
    // A medida de quem caiu é de antes da queda.
    const ping = link === 'online' ? pingFor(player.name) : NO_PING
    return {
      seat: index,
      name: player.name,
      you: index === seat,
      cards: '',
      link,
      linkText: linkTextOf(link, ping),
      note: LINK_NOTE[link],
      current: false,
      ...ping,
    }
  })
}

/** Sem ligação com quem conduz a mesa, o que ela disse por último sobre ele não vale mais. */
export const withoutHost = (
  players: readonly TablePlayer[],
  hostName: string,
): readonly TablePlayer[] =>
  players.map((player) =>
    player.name === hostName ? { ...player, online: false } : player,
  )

export interface SeatView extends PingView {
  /** Vazio quando o lugar está livre. */
  readonly name: string
  readonly you: boolean
  readonly note: string
  readonly link: Link | 'free'
  readonly linkText: string
}

/** Os quatro lugares da mesa, ocupados ou não. */
export const lobbySeats = (players: readonly PlayerView[]): SeatView[] =>
  Array.from({ length: MAX_PLAYERS }, (_, seat) => ({
    name: players[seat]?.name ?? '',
    you: players[seat]?.you ?? false,
    note: players[seat]?.note ?? '',
    link: players[seat]?.link ?? 'free',
    linkText: players[seat]?.linkText ?? '',
    path: players[seat]?.path ?? NO_PING.path,
    pathName: players[seat]?.pathName ?? '',
    ping: players[seat]?.ping ?? '',
  }))

export const matchPlayers = (
  players: readonly TablePlayer[],
  { seat, status, current, players: seats }: SeatState,
  links?: Links,
): PlayerView[] =>
  lobbyPlayers(players, seat, links).map((player) => {
    const isCurrent = status === 'playing' && player.seat === current
    return {
      ...player,
      name: player.you ? 'Você' : player.name,
      cards: countCards(seats[player.seat]?.cardCount ?? 0),
      current: isCurrent,
    }
  })

/**
 * O que a partida espera deste jogador agora, em poucas palavras. Vazio fora da vez dele. Para quem
 * só vê a mesa, diz de quem é a vez.
 */
export const cueOf = (
  { status, seat, current, phase }: SeatState,
  names: readonly string[] = [],
): string => {
  if (status !== 'playing') return ''
  if (seat === NOBODY) return CUES_ABOUT[phase](nameAt(names, current))
  return seat === current ? CUES[phase] : ''
}

/** O que dizer a quem já está na sala e espera a partida. Vazio para quem só precisa começar. */
export const adviceFor = (
  { leads, leader, players }: Leadership & { readonly players: readonly TablePlayer[] },
  /** A tela que todos veem no modo sofá: ela pode começar, mas ninguém está perto dela. */
  isScreen: boolean,
): string => {
  if (players.length < MIN_PLAYERS)
    return `A partida precisa de ao menos ${MIN_PLAYERS} pessoas. Cabem ${MAX_PLAYERS}.`
  if (isScreen && leader)
    return `${leader} começa pelo celular quando todos tiverem entrado.`
  return leads || !leader ? '' : `A partida começa quando ${leader} quiser.`
}

/** Por que esta pessoa está de fora. */
export const closedText = ({
  waiting,
  ended,
}: Extract<TableUpdate, { stage: 'closed' }>): string => {
  if (ended) return 'Quem criou a mesa a encerrou.'
  if (waiting) return 'A partida começou sem você. Você entra na próxima.'
  return 'A partida já começou sem você. Peça para entrar na próxima mesa.'
}

export const STATUS_TEXT: Record<SessionStatus, string> = {
  searching: 'Procurando a mesa. Confirme que quem a criou está com ela aberta.',
  live: '',
  'host-away': 'Quem criou a mesa saiu. A partida continua quando a pessoa voltar.',
  blocked: 'A conexão direta com a mesa falhou.',
  'guest-blocked': 'Alguém tentou entrar, mas a conexão direta falhou.',
  unreachable: 'Sem acesso aos servidores de encontro. Verifique a internet.',
  offline:
    'Você está sem internet. A mesa abre sozinha quando a conexão voltar. Enquanto isso, dá para jogar sozinho.',
  'newer-version':
    'Esta mesa usa uma versão mais nova do app. Volte ao início e toque em Atualizar.',
  'older-version':
    'Quem criou a mesa está com uma versão antiga do app. Peça para a pessoa atualizar.',
  'own-table':
    'Esta mesa é sua. Envie o link a outra pessoa e jogue por “Regicide com amigos”.',
  'other-tab': 'Sua mesa já está aberta em outra aba. Continue por lá.',
  failed: 'A mesa não abriu. Tente de novo.',
  'invalid-link': 'Este link não é válido. Peça um novo a quem criou a mesa.',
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
  'host-only': 'Só quem lidera a mesa pode fazer isso.',
  'too-few-players': 'É preciso ao menos mais uma pessoa na mesa.',
  'no-answer': 'A mesa não respondeu. Tente de novo.',
}
