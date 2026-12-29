import { createServer } from 'vite'
import type { TestProject } from 'vitest/node'

declare module 'vitest' {
  interface ProvidedContext {
    url: string
  }
}

/** Um servidor só dos fluxos: em desenvolvimento, para existir `window.inspection`. */
export default async ({ provide }: TestProject) => {
  const server = await createServer({
    // Porta e cache próprios, para rodar junto com o `pnpm dev`.
    cacheDir: 'node_modules/.vite-e2e',
    logLevel: 'silent',
    server: { port: 5199, strictPort: false },
  })
  await server.listen()
  const [url] = server.resolvedUrls?.local ?? []
  if (!url) throw new Error('O servidor dos fluxos não abriu')
  provide('url', url)
  return () => server.close()
}
