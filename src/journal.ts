import { type Random, seededRandom } from './cards'

/** O estado depois de uma jogada e o que aconteceu nela. */
export interface Moment<State, Event> {
  readonly state: State
  readonly events: readonly Event[]
}

export interface Rules<State, Command, Event> {
  /** Prepara a partida. É aqui e em `apply` que a sorte entra. */
  start(random: Random): Moment<State, Event>
  /** Decide o que acontece com um comando, ou o recusa. */
  apply(
    state: State,
    command: Command,
    random: Random,
  ):
    | ({ readonly ok: true } & Moment<State, Event>)
    | { readonly ok: false; readonly reason: string }
  /** Soma um fato ao estado, sem decidir nada. O primeiro fato parte de `null`. */
  evolve(state: State | null, event: Event): State
}

/**
 * A partida inteira: o que aconteceu em cada jogada. A primeira entrada é a preparação. Os
 * eventos revelam o baralho e as mãos, então o diário não pode ser enviado a jogadores ou
 * espectadores durante a partida.
 */
export interface Journal<Event> {
  readonly id: string
  readonly entries: readonly (readonly Event[])[]
}

export interface Match<State, Command, Event> {
  readonly journal: Journal<Event>
  readonly moment: Moment<State, Event>
  /** Aplica o comando e registra o que aconteceu. Um comando recusado não deixa rastro. */
  send(command: Command): boolean
}

export const startMatch = <State, Command, Event>(
  rules: Rules<State, Command, Event>,
  id: string,
  random: Random,
): Match<State, Command, Event> => {
  let moment = rules.start(random)
  let journal: Journal<Event> = { id, entries: [moment.events] }
  return {
    get journal() {
      return journal
    },
    get moment() {
      return moment
    },
    send: (command) => {
      const result = rules.apply(moment.state, command, random)
      if (!result.ok) return false
      moment = { state: result.state, events: result.events }
      journal = { ...journal, entries: [...journal.entries, result.events] }
      return true
    },
  }
}

export const startNewMatch = <State, Command, Event>(
  rules: Rules<State, Command, Event>,
): Match<State, Command, Event> => {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0
  return startMatch(rules, crypto.randomUUID(), seededRandom(seed))
}

/** Refaz a partida só com os fatos, sem sorteio nem regra. O índice é o da jogada. */
export const replay = <State, Event>(
  { evolve }: Pick<Rules<State, never, Event>, 'evolve'>,
  { entries }: Journal<Event>,
): Moment<State, Event>[] => {
  let state: State | null = null
  return entries.map((events) => {
    for (const event of events) state = evolve(state, event)
    if (state === null) throw new Error('O diário não começa pela preparação da partida')
    return { state, events }
  })
}
