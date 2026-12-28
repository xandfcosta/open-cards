import { seededRandom } from './cards'
import {
  type Journal,
  type Match,
  type Moment,
  type Rules,
  resumeMatch,
  startMatch,
} from './journal'
import { reportUnsaved } from './unsaved'

/** Aumente quando um evento mudar de formato: partidas guardadas no anterior são ignoradas. */
export const FORMAT = 1

interface Saved<Event> {
  readonly format: number
  readonly journal: Journal<Event>
}

export interface SavedMatches<State, Command, Event, Reason extends string> {
  /** A partida guardada, se houver uma que sirva. Só consulta: não começa nem grava nada. */
  saved(): Moment<State, Event> | null
  /** Continua a partida guardada ou, se não houver uma que sirva, começa outra. */
  open(): Match<State, Command, Event, Reason>
  /** Começa outra partida no lugar da guardada. */
  restart(): Match<State, Command, Event, Reason>
  /** Põe a partida guardada, se houver, entre as passadas. */
  keep(): Promise<void>
}

/** Uma sorte nova a cada chamada. */
export const freshRandom = () =>
  seededRandom(crypto.getRandomValues(new Uint32Array(1))[0] ?? 0)

/**
 * Guarda o diário neste navegador a cada jogada, para que recarregar a página não acabe com
 * a partida.
 */
export const savedMatches = <State, Command, Event, Reason extends string>(
  key: string,
  rules: Rules<State, Command, Event, Reason>,
  storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage,
  /** Recebe o diário a cada jogada, para que a partida continue existindo depois de outra. */
  archive: (journal: Journal<Event>) => Promise<void> = async () => {},
): SavedMatches<State, Command, Event, Reason> => {
  type Playing = Match<State, Command, Event, Reason>

  const save = (journal: Journal<Event>) => {
    const saved: Saved<Event> = { format: FORMAT, journal }
    try {
      storage.setItem(key, JSON.stringify(saved))
    } catch (error) {
      // Sem espaço ou sem permissão, a partida segue; só não sobrevive a recarregar.
      console.error('Falha ao guardar a partida', error)
      reportUnsaved()
    }
    void archive(journal)
  }

  const saving = (match: Playing): Playing => ({
    get journal() {
      return match.journal
    },
    get moment() {
      return match.moment
    },
    send: (command) => {
      const reply = match.send(command)
      if (reply.ok) save(match.journal)
      return reply
    },
  })

  const load = (): Playing | null => {
    try {
      const saved: Saved<Event> | null = JSON.parse(storage.getItem(key) ?? 'null')
      if (saved?.format !== FORMAT) return null
      return resumeMatch(rules, saved.journal, freshRandom())
    } catch (error) {
      console.error('A partida guardada não pôde ser lida', error)
      return null
    }
  }

  const restart = () => {
    const match = startMatch(rules, crypto.randomUUID(), freshRandom())
    save(match.journal)
    return saving(match)
  }

  return {
    saved: () => load()?.moment ?? null,
    open: () => {
      const match = load()
      return match ? saving(match) : restart()
    },
    restart,
    keep: async () => {
      const match = load()
      if (match) await archive(match.journal)
    },
  }
}
