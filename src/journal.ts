import type { Random } from './cards'

/** O estado depois de uma jogada e o que aconteceu nela. */
export interface Moment<State, Event> {
  readonly state: State
  readonly events: readonly Event[]
}

export type Refusal<Reason> = { readonly ok: false; readonly reason: Reason }

export interface Rules<State, Command, Event, Reason extends string = string> {
  /** Prepara a partida. É aqui e em `apply` que a sorte entra. */
  start(random: Random): Moment<State, Event>
  /** Decide o que acontece com um comando, ou o recusa. */
  apply(
    state: State,
    command: Command,
    random: Random,
  ): ({ readonly ok: true } & Moment<State, Event>) | Refusal<Reason>
  /** Soma um fato ao estado, sem decidir nada. O primeiro fato parte de `null`. */
  evolve(state: State | null, event: Event): State
  /** O comando de quem larga a partida no meio. */
  readonly giveUp: Command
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

/** A preparação sozinha não é uma partida: ninguém jogou ainda. */
export const hasPlays = ({ entries }: Journal<unknown>): boolean => entries.length > 1

export type Reply<Reason> = { readonly ok: true } | Refusal<Reason>

export interface Match<State, Command, Event, Reason extends string = string> {
  readonly journal: Journal<Event>
  readonly moment: Moment<State, Event>
  /** Aplica o comando e registra o que aconteceu. A recusa diz o motivo e não deixa rastro. */
  send(command: Command): Reply<Reason>
}

/** Segue jogando a partir do último momento do diário. */
const playFrom = <State, Command, Event, Reason extends string>(
  rules: Rules<State, Command, Event, Reason>,
  lastMoment: Moment<State, Event>,
  pastJournal: Journal<Event>,
  random: Random,
): Match<State, Command, Event, Reason> => {
  let moment = lastMoment
  let journal = pastJournal
  return {
    get journal() {
      return journal
    },
    get moment() {
      return moment
    },
    send: (command) => {
      const result = rules.apply(moment.state, command, random)
      if (!result.ok) return { ok: false, reason: result.reason }
      moment = { state: result.state, events: result.events }
      journal = { ...journal, entries: [...journal.entries, result.events] }
      return { ok: true }
    },
  }
}

export const startMatch = <State, Command, Event, Reason extends string>(
  rules: Rules<State, Command, Event, Reason>,
  id: string,
  random: Random,
): Match<State, Command, Event, Reason> => {
  const moment = rules.start(random)
  return playFrom(rules, moment, { id, entries: [moment.events] }, random)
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

/** Continua uma partida guardada. O que já aconteceu não muda; a sorte daqui em diante é nova. */
export const resumeMatch = <State, Command, Event, Reason extends string>(
  rules: Rules<State, Command, Event, Reason>,
  journal: Journal<Event>,
  random: Random,
): Match<State, Command, Event, Reason> => {
  const moment = replay(rules, journal).at(-1)
  if (!moment) throw new Error('O diário está vazio')
  return playFrom(rules, moment, journal, random)
}
