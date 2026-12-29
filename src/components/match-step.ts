/** A partida e a jogada em que uma view foi tirada. */
export interface Moment {
  readonly match: string
  readonly step: number
}

/**
 * Como a mesa chega à nova view: já está nela, conta a jogada seguinte ou se monta do zero. Só se
 * conta a jogada logo depois da que está na mesa, porque as outras perderam fatos no caminho.
 */
export const stepTo = (
  before: Moment | null,
  { match, step }: Moment,
): 'same' | 'next' | 'fresh' => {
  if (before?.match !== match) return 'fresh'
  if (step === before.step) return 'same'
  return step === before.step + 1 ? 'next' : 'fresh'
}
