import type { CardFace } from '../components/card-mat'
import type { PastMatch } from '../match-archive'
import type { Fact } from '../match-summary'
import { linkToMatch } from './link'
import { openPast } from './open-past'
import type { PastGame } from './past-game'

/** Uma linha do histórico de um jogo. */
export interface PastRow {
  readonly id: string
  readonly game: string
  readonly href: string
  readonly when: string
  readonly result: string
  readonly detail: string
  /** Com quem se jogou ou, no jogo de uma pessoa só, o tamanho da partida. */
  readonly note: string
  readonly cover: CardFace
  readonly curve: readonly number[]
  /** Uma partida sem fim ainda guarda segredos, e não se compartilha. */
  readonly shareable: boolean
}

/** A ficha de um jogo no hub e o histórico que ela abre. */
export interface GameRecord {
  readonly facts: readonly Fact[]
  readonly rows: readonly PastRow[]
}

export const GAME_NAMES: Readonly<Record<string, string>> = {
  scoundrel: 'Scoundrel',
  regicide: 'Regicide',
}

const dayOf = (date: Date): number =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000

const dayText = (date: Date, now: Date): string => {
  const daysAgo = dayOf(now) - dayOf(date)
  if (daysAgo === 0) return 'Hoje'
  if (daysAgo === 1) return 'Ontem'
  return date.toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  })
}

export const whenText = (playedAt: number, now: Date): string => {
  const date = new Date(playedAt)
  const time = date.toLocaleTimeString('pt-BR', { hour: 'numeric', minute: '2-digit' })
  return `${dayText(date, now)}, ${time}`
}

interface Opened {
  readonly match: PastMatch
  readonly past: PastGame
}

/** Uma partida que não puder ser lida fica de fora, e não derruba as outras. */
const openAll = (matches: readonly PastMatch[]): Opened[] =>
  matches.flatMap((match) => {
    try {
      return [{ match, past: openPast(match) }]
    } catch (error) {
      console.error('Uma partida guardada não pôde ser lida', error)
      return []
    }
  })

const factsOf = (opened: readonly Opened[]): Fact[] => {
  const finished = opened.map(({ past }) => past).filter((p) => p.status !== 'playing')
  const [best] = finished.toSorted((a, b) => b.score - a.score)
  const wins = finished.filter(({ status }) => status === 'won').length
  return [
    { name: 'Partidas', value: String(opened.length) },
    { name: 'Vitórias', value: String(wins) },
    { name: 'Melhor', value: best?.detail ?? 'Nenhuma ainda' },
  ]
}

const toRow = ({ match, past }: Opened, now: Date): PastRow => {
  const plays = past.plays.length - 1
  return {
    id: match.journal.id,
    game: match.game,
    href: linkToMatch(match.journal.id),
    when: whenText(match.playedAt, now),
    result: past.result,
    detail: past.detail,
    note: past.company || (plays === 1 ? '1 jogada' : `${plays} jogadas`),
    cover: past.cover,
    curve: past.summary.curve,
    shareable: past.status !== 'playing',
  }
}

export const recordOf = (
  game: string,
  matches: readonly PastMatch[],
  now: Date,
): GameRecord => {
  const opened = openAll(matches.filter((match) => match.game === game))
  return { facts: factsOf(opened), rows: opened.map((item) => toRow(item, now)) }
}

/** Quantas partidas cabem no hub sem esconder os jogos. */
const RECENT = 6

/** As últimas partidas de todos os jogos. Aqui a linha diz de qual jogo ela é. */
export const recentRows = (matches: readonly PastMatch[], now: Date): PastRow[] =>
  openAll(matches.slice(0, RECENT)).map((item) => {
    const row = toRow(item, now)
    return { ...row, note: GAME_NAMES[row.game] ?? '' }
  })
