import type { CardFace } from '../components/card-mat'
import type { MatchSummary } from '../match-summary'

/** O que se vê de uma jogada sem abrir a mesa. */
export interface PastPlay {
  readonly cards: readonly CardFace[]
  /** O que aconteceu, quando nenhuma carta conta. */
  readonly label: string
  readonly text: string
}

export interface PastHand {
  readonly seat: number
  readonly name: string
}

/** Uma partida guardada, pronta para ser revista. Cada jogo monta a sua a partir do diário. */
export interface PastGame {
  readonly status: 'playing' | 'won' | 'lost'
  readonly result: string
  readonly detail: string
  /** O resultado dito a quem não jogou. */
  readonly headline: string
  /** Para comparar partidas do mesmo jogo: a maior é a melhor. */
  readonly score: number
  /** Com quem se jogou. */
  readonly company: string
  /** A carta que resume a partida. */
  readonly cover: CardFace
  readonly summary: MatchSummary
  readonly plays: readonly PastPlay[]
  /** As mãos que se podem rever. Vazio quando só há a própria. */
  readonly hands: readonly PastHand[]
  /** O que a mesa do jogo desenha depois da jogada, com a mão de `seat` à vista. */
  viewAt(step: number, seat: number): object
  /** Os jogadores em volta da mesa. Vazio quando se joga sozinho. */
  playersAt(step: number): readonly object[]
}
