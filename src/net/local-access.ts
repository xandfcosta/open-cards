/** Nenhum aparelho precisa existir neste endereço: basta ele ser de uma rede local. */
const SOMEWHERE_LOCAL = 'http://192.168.255.254/'
const ASK_TIMEOUT_MS = 5_000

/**
 * Se o navegador pode falar com os aparelhos do mesmo Wi-Fi. `ask`: dá para pedir. `elsewhere`: este
 * aparelho não impede a conexão, mas o outro pode impedir. `unknown`: o navegador não diz.
 */
export type LocalAccess = 'ask' | 'denied' | 'granted' | 'unknown' | 'elsewhere'

const FROM_STATE: Record<PermissionState, LocalAccess> = {
  prompt: 'ask',
  denied: 'denied',
  granted: 'granted',
}

/**
 * Diz agora e a cada mudança se este aparelho pode usar a rede local. Só o Android fecha essa rede ao
 * WebRTC sem avisar; o Safari do iPhone não precisa de permissão. Devolve como parar.
 */
export const followLocalAccess = (
  onChange: (access: LocalAccess) => void,
): (() => void) => {
  if (!/Android/.test(navigator.userAgent)) {
    onChange('elsewhere')
    return () => {}
  }
  const following = new AbortController()
  const { signal } = following
  // O TypeScript ainda não conhece este nome, e o navegador que também não conhece rejeita.
  navigator.permissions.query({ name: 'local-network' as PermissionName }).then(
    (permission) => {
      if (signal.aborted) return
      const tell = () => onChange(FROM_STATE[permission.state])
      permission.addEventListener('change', tell, { signal })
      tell()
    },
    () => {
      if (!signal.aborted) onChange('unknown')
    },
  )
  return () => following.abort()
}

/**
 * Faz o navegador pedir a permissão. O WebRTC não abre esse pedido, mas qualquer chamada a um endereço
 * local abre. A resposta da pessoa chega por `followLocalAccess`, e a da chamada não importa.
 */
export const askLocalAccess = (): void => {
  fetch(SOMEWHERE_LOCAL, {
    mode: 'no-cors',
    signal: AbortSignal.timeout(ASK_TIMEOUT_MS),
  }).catch(() => {})
}
