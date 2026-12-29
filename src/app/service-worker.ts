/** Preenchido por `offline-files.ts` no build. */
declare const __APP__: {
  /** Muda sempre que qualquer arquivo do site muda. */
  readonly version: string
  /** Endereços relativos a este arquivo: o site funciona em qualquer pasta. */
  readonly files: readonly string[]
}

declare const self: ServiceWorkerGlobalScope

/** Outro projeto pode estar no mesmo domínio, como no localhost: só se mexe no que tem este prefixo. */
const PREFIX = 'open-cards-'
const { version, files } = __APP__
const CACHE = PREFIX + version
const PAGE = './'

/** Guarda a versão inteira ou nada, para nunca misturar arquivos de duas. */
const keepVersion = async () => {
  const cache = await caches.open(CACHE)
  await Promise.all(
    files.map(async (path) => {
      // A versão no endereço passa por cima das cópias que o servidor e o navegador têm.
      const response = await fetch(`${path}?v=${version}`)
      if (!response.ok) throw new Error(`Falha ao guardar ${path}: ${response.status}`)
      await cache.put(path, response)
    }),
  )
}

const forgetOthers = async () => {
  const names = await caches.keys()
  await Promise.all(
    names
      .filter((name) => name.startsWith(PREFIX) && name !== CACHE)
      .map((name) => caches.delete(name)),
  )
}

const answer = async (request: Request) => {
  const cache = await caches.open(CACHE)
  const kept = await cache.match(request.mode === 'navigate' ? PAGE : request, {
    ignoreSearch: true,
    // O servidor pode variar a resposta pelo cabeçalho do pedido, mas a cópia é sempre a mesma.
    ignoreVary: true,
  })
  return kept ?? fetch(request)
}

// A versão nova espera: só assume quando a pessoa aceita ou quando fecha o jogo em todas as abas.
self.addEventListener('install', (event) => event.waitUntil(keepVersion()))
self.addEventListener('activate', (event) => event.waitUntil(forgetOthers()))
self.addEventListener('message', ({ data }) => {
  if (data === 'take-over') void self.skipWaiting()
})
self.addEventListener('fetch', (event) => {
  const { method, url } = event.request
  // Os servidores de encontro e o resto da internet não passam por aqui.
  if (method === 'GET' && url.startsWith(self.registration.scope))
    event.respondWith(answer(event.request))
})

export {}
