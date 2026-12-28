/** Chamados quando o navegador não deixa guardar uma partida. */
const listeners = new Set<() => void>()
let failed = false

export const reportUnsaved = (): void => {
  failed = true
  for (const listener of listeners) listener()
}

/** Avisa também do que já falhou: a partida é guardada antes de a tela existir. */
export const onUnsaved = (listener: () => void): (() => void) => {
  listeners.add(listener)
  if (failed) listener()
  return () => listeners.delete(listener)
}
