import type { CardFace } from './components/card-mat'

export interface Fact {
  readonly name: string
  readonly value: string
}

export interface Foe extends CardFace {
  readonly fallen: boolean
}

/** O que se conta de uma partida encerrada, sem nome de ninguém. Cada jogo calcula o seu do diário. */
export interface MatchSummary {
  /** Do mais importante ao menos: onde falta espaço, só os primeiros aparecem. */
  readonly facts: readonly Fact[]
  /** De 0 a 1, um valor por jogada. Vazio enquanto a partida não acaba. */
  readonly curve: readonly number[]
  readonly curveName: string
  /** O valor no alto da curva. */
  readonly curveTop: string
  /** Como a curva terminou. */
  readonly curveEnd: string
  /** Os inimigos na ordem em que aparecem. Vazio no jogo que não os tem contados. */
  readonly foes: readonly Foe[]
}

export const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0)

export const NO_SUMMARY: MatchSummary = {
  facts: [],
  curve: [],
  curveName: '',
  curveTop: '',
  curveEnd: '',
  foes: [],
}
