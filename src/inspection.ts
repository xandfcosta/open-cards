/**
 * Só em desenvolvimento: deixa em `window.inspection` as partidas jogadas e as fotos
 * recebidas nesta página, para comparar o que dois navegadores viram.
 */
const inspection = { matches: [] as unknown[], received: [] as unknown[] }

if (import.meta.env.DEV) Object.assign(globalThis, { inspection })

export const inspectMatch = (match: unknown): void => {
  if (import.meta.env.DEV) inspection.matches.push(match)
}

export const inspectReceived = (view: unknown): void => {
  if (import.meta.env.DEV) inspection.received.push(view)
}
