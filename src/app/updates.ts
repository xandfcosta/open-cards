const HOUR_MS = 3_600_000

const listeners = new Set<() => void>()
/** A versão nova, já guardada inteira e esperando a vez. */
let next: ServiceWorker | null = null

const announce = (worker: ServiceWorker) => {
  next = worker
  for (const listener of listeners) listener()
}

const watch = (registration: ServiceWorkerRegistration) => {
  // Sem versão atual não há troca: é a primeira visita.
  const check = () => {
    if (registration.waiting && navigator.serviceWorker.controller)
      announce(registration.waiting)
  }
  check()
  registration.addEventListener('updatefound', () => {
    registration.installing?.addEventListener('statechange', check)
  })
  // Trocar de tela não recarrega a página, e o navegador só procura versão nova ao carregar.
  let lookedAt = Date.now()
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || Date.now() - lookedAt < HOUR_MS) return
    lookedAt = Date.now()
    // Sem internet não há o que procurar: tenta-se de novo na próxima vez.
    registration.update().catch(() => {})
  })
}

/** Guarda o jogo neste aparelho, para abrir sem internet. Só no site publicado. */
export const keepOffline = (): void => {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  navigator.serviceWorker
    .register('./service-worker.js')
    .then(watch)
    .catch((error) => console.error('O jogo não foi guardado para abrir offline', error))
}

/** Avisa também da versão que chegou antes de a tela existir. */
export const onNewVersion = (listener: () => void): (() => void) => {
  listeners.add(listener)
  if (next) listener()
  return () => listeners.delete(listener)
}

/** Troca de versão e recarrega só esta aba: outra pode ter uma partida em andamento. */
export const applyNewVersion = (): void => {
  // Outra aba já pode ter aceitado a mesma versão.
  if (next?.state !== 'installed') {
    location.reload()
    return
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), {
    once: true,
  })
  next.postMessage('take-over')
}
