import type { PastMatch } from '../match-archive'

/** Onde se vê a partida que veio numa imagem. */
export const RECEIVED_LINK = '#received'

let received: PastMatch | null = null

/** Quem recebe uma partida só assiste: ela não é guardada, e some quando a página fecha. */
export const receiveMatch = (match: PastMatch): void => {
  received = match
}

export const receivedMatch = (): PastMatch | null => received
