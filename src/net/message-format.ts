import type { HostStatus } from './host-room'

/**
 * O formato do que cada sala manda aos convidados. Aumente quando a versão anterior do app não souber
 * mais ler: campo novo que ela possa ignorar não conta.
 */
export const TABLE_FORMAT = 1
export const BROADCAST_FORMAT = 1

/** As versões que ainda não mandavam o formato. */
const UNMARKED = 1

export type Marked<Message> = Message & { readonly format: number }

/** Diz a quem recebe em que formato a mensagem está. */
export const mark = <Message extends object>(
  message: Message,
  format: number,
): Marked<Message> => ({ ...message, format })

interface Reader<Message> {
  readonly format: number
  onMessage(message: Message): void
  onStatus(status: HostStatus): void
}

/**
 * Confere o formato do que chega. Cada aparelho troca de versão quando a pessoa quer, então quem criou
 * a sala e quem entrou podem estar em versões diferentes. Use o `onStatus` devolvido no lugar do
 * original: a ligação estar boa não desmente a diferença.
 */
export const readMessages = <Message extends object>({
  format,
  onMessage,
  onStatus,
}: Reader<Message>) => {
  let mismatch: HostStatus | null = null
  return {
    receive: (received: unknown) => {
      if (typeof received !== 'object' || received === null) {
        console.error('Chegou uma mensagem que não dá para ler', received)
        return
      }
      const { format: theirs = UNMARKED, ...message } = received as Partial<
        Marked<Message>
      >
      if (theirs !== format) {
        mismatch = theirs > format ? 'newer-version' : 'older-version'
        onStatus(mismatch)
        return
      }
      // Quem criou a sala, ou este aparelho, trocou de versão.
      if (mismatch) onStatus('live')
      mismatch = null
      onMessage(message as unknown as Message)
    },
    onStatus: (status: HostStatus) =>
      onStatus(status === 'live' && mismatch ? mismatch : status),
  }
}
