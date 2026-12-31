/** De quanto em quanto tempo se pergunta. */
const BEAT_MS = 3_000
/** Sem resposta por mais que isso, a pessoa conta como desconectada. */
const SILENCE_MS = 5_000

export interface PulseSetup {
  /** As abas de cada usuário que a conexão ainda diz estarem aqui. */
  users(): Readonly<Record<string, readonly string[]>>
  /** Diz em quantos milissegundos a aba respondeu, e rejeita se ela sair. */
  ping(peerId: string): Promise<number>
  /** A aba que respondeu primeiro. */
  onAnswer(userId: string, peerId: string, ms: number): void
  onSilent(userId: string): void
  onBack(userId: string): void
}

/**
 * Ouve se cada pessoa continua respondendo. A conexão demora a notar uma queda, e um celular
 * bloqueado a mantém aberta sem ninguém do outro lado. Devolve como parar.
 */
export const listenPulse = ({
  users,
  ping,
  onAnswer,
  onSilent,
  onBack,
}: PulseSetup): (() => void) => {
  const asked = new Map<string, ReturnType<typeof setTimeout>>()
  const silent = new Set<string>()
  let stopped = false

  const ask = async (userId: string, peerIds: readonly string[]) => {
    const giveUp = setTimeout(() => {
      // Do mesmo silêncio só se avisa uma vez.
      if (silent.has(userId)) return
      silent.add(userId)
      onSilent(userId)
    }, SILENCE_MS)
    asked.set(userId, giveUp)
    try {
      const first = await Promise.any(
        peerIds.map(async (peerId) => ({ peerId, ms: await ping(peerId) })),
      )
      if (stopped) return
      if (silent.delete(userId)) onBack(userId)
      onAnswer(userId, first.peerId, first.ms)
    } catch {
      // Todas as abas saíram ou demoraram demais: a próxima batida pergunta às que houver.
    } finally {
      asked.delete(userId)
      clearTimeout(giveUp)
    }
  }

  const beat = setInterval(() => {
    const present = users()
    // Quem saiu de vez é aviso da conexão. Se voltar, chega como alguém novo.
    for (const userId of silent) if (!present[userId]) silent.delete(userId)
    for (const [userId, peerIds] of Object.entries(present))
      if (peerIds.length > 0 && !asked.has(userId)) void ask(userId, peerIds)
  }, BEAT_MS)

  return () => {
    stopped = true
    clearInterval(beat)
    for (const giveUp of asked.values()) clearTimeout(giveUp)
  }
}
