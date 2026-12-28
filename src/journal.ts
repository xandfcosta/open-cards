import { type Random, seededRandom } from './cards'

/** O estado depois de um comando e os eventos que levaram a ele. */
export interface Moment<State, Event> {
  readonly state: State
  /** Vazio só no começo da partida. */
  readonly events: readonly Event[]
}

/** O que um jogo oferece para ser registrado e refeito. Toda a sorte vem de `random`. */
export interface Rules<State, Command, Event> {
  start(random: Random): State
  apply(
    state: State,
    command: Command,
    random: Random,
  ):
    | ({ readonly ok: true } & Moment<State, Event>)
    | { readonly ok: false; readonly reason: string }
}

/**
 * A partida inteira: a semente e os comandos aceitos, em ordem. O estado nunca é salvo,
 * porque `replay` o refaz. A semente revela o baralho, então o diário não pode ser enviado
 * a jogadores ou espectadores durante a partida.
 */
export interface Journal<Command> {
  readonly id: string
  readonly seed: number
  readonly commands: readonly Command[]
}

export interface Match<State, Command, Event> {
  readonly journal: Journal<Command>
  readonly moment: Moment<State, Event>
  /** Aplica e registra o comando. Um comando recusado não deixa rastro. */
  send(command: Command): boolean
}

export const startMatch = <State, Command, Event>(
  rules: Rules<State, Command, Event>,
  id: string,
  seed: number,
): Match<State, Command, Event> => {
  const random = seededRandom(seed)
  let journal: Journal<Command> = { id, seed, commands: [] }
  let moment: Moment<State, Event> = { state: rules.start(random), events: [] }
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
      journal = { ...journal, commands: [...journal.commands, command] }
      return true
    },
  }
}

export const startNewMatch = <State, Command, Event>(
  rules: Rules<State, Command, Event>,
): Match<State, Command, Event> => {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0
  return startMatch(rules, crypto.randomUUID(), seed)
}

/** Refaz a partida: o índice é o número de comandos já aplicados. */
export const replay = <State, Command, Event>(
  rules: Rules<State, Command, Event>,
  { id, seed, commands }: Journal<Command>,
): Moment<State, Event>[] => {
  const match = startMatch(rules, id, seed)
  const moments = [match.moment]
  for (const command of commands) {
    if (!match.send(command)) {
      throw new Error(`O comando ${moments.length} do diário não é válido nestas regras`)
    }
    moments.push(match.moment)
  }
  return moments
}
