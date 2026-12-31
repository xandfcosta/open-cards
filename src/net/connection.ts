/**
 * Por onde a conexão com outro aparelho passa. `local`: pela mesma rede, sem sair para a internet.
 * `unknown`: o navegador não diz o bastante para afirmar.
 */
export type Path = 'local' | 'internet' | 'unknown'

/** A ligação com outro aparelho, medida agora. */
export interface Connection {
  readonly path: Path
  /** Quanto uma mensagem leva para ir e voltar. */
  readonly ms: number
}

/** A última medida de cada jogador, pelo nome. */
export type Connections = ReadonlyMap<string, Connection>

const PATHS: readonly unknown[] = ['local', 'internet', 'unknown'] satisfies Path[]

/** Lê as medidas que chegaram pela rede, e deixa de fora o que não der para mostrar. */
export const readConnections = (received: unknown): Connections => {
  const connections = new Map<string, Connection>()
  if (!Array.isArray(received)) return connections
  for (const entry of received) {
    const [name, measure] = Array.isArray(entry) ? entry : []
    const { path, ms } = Object(measure)
    if (typeof name === 'string' && typeof ms === 'number' && PATHS.includes(path))
      connections.set(name, { path, ms })
  }
  return connections
}

/** O outro lado da conexão. O navegador esconde o endereço de quem não liberou a câmera. */
export interface Side {
  readonly type: string
  readonly address: string
}

const isHidden = (address: string) => address === '' || address.endsWith('.local')

/** Os endereços que só existem dentro de uma rede. */
const PRIVATE = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|fe[89ab])/i

/** Redes de operadora e de VPN: o endereço é interno, e o aparelho pode estar longe. */
const OVERLAY = /^(100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|f[cd])/i

/** A parte do endereço IPv6 que identifica a rede: os quatro primeiros grupos. */
const networkOf = (address: string): string => {
  const [head = '', tail] = address.split('::')
  const groups = head.split(':').filter(Boolean)
  const after = tail?.split(':').filter(Boolean) ?? []
  while (groups.length + after.length < 8) groups.push('0')
  return [...groups, ...after]
    .slice(0, 4)
    .map((group) => Number.parseInt(group, 16))
    .join(':')
}

/**
 * `localType`: o tipo do endereço que este aparelho usa na conexão. `here`: todos os que ele sabe ter.
 */
export const pathTo = (
  { type, address }: Side,
  localType: string,
  here: readonly string[],
): Path => {
  if (isHidden(address)) {
    // Um roteador no caminho troca o endereço dos dois lados. Se os dois saíram com o próprio, ou o do
    // outro só não foi reconhecido (`prflx`), a conexão não deixou a rede.
    const isUntouched = type === 'host' || type === 'prflx'
    return localType === 'host' && isUntouched ? 'local' : 'internet'
  }
  if (PRIVATE.test(address)) return 'local'
  if (OVERLAY.test(address)) return 'unknown'
  if (!address.includes(':')) return 'internet'
  // No IPv6 todo aparelho tem endereço da internet, até para falar com o do lado.
  const networks = here.filter((own) => own.includes(':')).map(networkOf)
  if (networks.length === 0) return 'unknown'
  return networks.includes(networkOf(address)) ? 'local' : 'internet'
}

/** Os campos que interessam. O Firefox marca o par escolhido em vez de citá-lo no transporte. */
interface Stat {
  readonly id: string
  readonly type: string
  readonly selected?: boolean
  readonly selectedCandidatePairId?: string
  readonly localCandidateId?: string
  readonly remoteCandidateId?: string
  readonly candidateType?: string
  readonly address?: string | null
}

export const pathIn = (stats: readonly Stat[]): Path => {
  const find = (id: string | undefined) => stats.find((stat) => stat.id === id)
  const chosen = stats.find((stat) => stat.selectedCandidatePairId)
  const pair =
    find(chosen?.selectedCandidatePairId) ??
    stats.find(({ type, selected }) => type === 'candidate-pair' && selected)
  const [local, remote] = [find(pair?.localCandidateId), find(pair?.remoteCandidateId)]
  if (!local?.candidateType || !remote?.candidateType) return 'unknown'
  return pathTo(
    { type: remote.candidateType, address: remote.address ?? '' },
    local.candidateType,
    stats
      .filter(({ type }) => type === 'local-candidate')
      .map((own) => own.address ?? ''),
  )
}

/** O caminho em uso, que pode mudar no meio da conexão. */
export const pathOf = async (connection: RTCPeerConnection | null): Promise<Path> => {
  if (!connection) return 'unknown'
  try {
    return pathIn([...(await connection.getStats()).values()])
  } catch (error) {
    console.error('Falha ao ler o caminho da conexão', error)
    return 'unknown'
  }
}
