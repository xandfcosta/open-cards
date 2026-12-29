import { hasPlays, type Journal } from './journal'
import { FORMAT } from './saved-match'
import { reportUnsaved } from './unsaved'

const DATABASE = 'open-cards'
const STORE = 'matches'

export interface PastMatch {
  readonly game: string
  /** Os nomes na ordem dos lugares. Vazio quando se joga sozinho. */
  readonly players: readonly string[]
  /** O lugar de quem jogou neste navegador. */
  readonly seat: number
  readonly journal: Journal<unknown>
  /** Quando foi a última jogada, em milissegundos. */
  readonly playedAt: number
}

/** Uma partida apagada deixa só o número de jogadas, para não voltar ao recarregar a mesa dela. */
interface Kept {
  readonly id: string
  readonly plays: number
  readonly format: number
  readonly match?: PastMatch
}

const resultOf = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

const finished = (transaction: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error)
  })

const openDatabase = (): Promise<IDBDatabase> => {
  const request = indexedDB.open(DATABASE, 1)
  request.onupgradeneeded = () =>
    request.result.createObjectStore(STORE, { keyPath: 'id' })
  return resultOf(request)
}

let database: Promise<IDBDatabase> | null = null

const storeFor = async (mode: IDBTransactionMode): Promise<IDBObjectStore> => {
  database ??= openDatabase()
  try {
    return (await database).transaction(STORE, mode).objectStore(STORE)
  } catch (error) {
    // Na próxima vez, tenta abrir de novo.
    database = null
    throw error
  }
}

/**
 * Guarda a partida até onde ela foi. Repetir não muda nada: só uma jogada nova é gravada. A
 * partida em que ninguém jogou fica de fora.
 */
export const keepMatch = async (match: Omit<PastMatch, 'playedAt'>): Promise<void> => {
  const { id, entries } = match.journal
  const plays = entries.length
  if (!hasPlays(match.journal)) return
  try {
    const store = await storeFor('readwrite')
    const kept: Kept | undefined = await resultOf(store.get(id))
    if (kept && kept.plays >= plays) return
    const next: Kept = {
      id,
      plays,
      format: FORMAT,
      match: { ...match, playedAt: Date.now() },
    }
    store.put(next)
    await finished(store.transaction)
  } catch (error) {
    console.error('Falha ao guardar a partida entre as passadas', error)
    reportUnsaved()
  }
}

/** A forma de guardar as partidas que uma pessoa joga sozinha. */
export const keepSolo = (game: string) => (journal: Journal<unknown>) =>
  keepMatch({ game, players: [], seat: 0, journal })

const readable = ({ format, match }: Kept): readonly PastMatch[] =>
  match && format === FORMAT ? [match] : []

/** Da mais recente à mais antiga. */
export const pastMatches = async (): Promise<PastMatch[]> => {
  const kept: Kept[] = await resultOf((await storeFor('readonly')).getAll())
  return kept.flatMap(readable).sort((a, b) => b.playedAt - a.playedAt)
}

export const pastMatch = async (id: string): Promise<PastMatch | null> => {
  const kept: Kept | undefined = await resultOf((await storeFor('readonly')).get(id))
  return (kept && readable(kept)[0]) ?? null
}

/** Apaga estas partidas deste navegador. Não há como desfazer. */
export const eraseMatches = async (matches: readonly PastMatch[]): Promise<void> => {
  const store = await storeFor('readwrite')
  for (const { journal } of matches) {
    const erased: Kept = {
      id: journal.id,
      plays: journal.entries.length,
      format: FORMAT,
    }
    store.put(erased)
  }
  await finished(store.transaction)
}
