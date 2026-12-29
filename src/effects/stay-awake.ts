/**
 * Não deixa a tela apagar enquanto esta página está à vista. O navegador solta o pedido quando ela
 * é escondida, então ele é refeito na volta. Devolve como parar.
 */
export const stayAwake = (): (() => void) => {
  const watching = new AbortController()
  let lock: WakeLockSentinel | null = null

  const hold = async () => {
    if (document.hidden || !('wakeLock' in navigator)) return
    try {
      lock = await navigator.wakeLock.request('screen')
      if (watching.signal.aborted) void lock.release()
    } catch (error) {
      // Com pouca bateria o aparelho recusa, e a partida segue do mesmo jeito.
      console.warn('A tela pode apagar sozinha', error)
    }
  }

  document.addEventListener('visibilitychange', hold, { signal: watching.signal })
  void hold()
  return () => {
    watching.abort()
    void lock?.release()
  }
}
