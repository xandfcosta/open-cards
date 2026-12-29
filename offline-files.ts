import type { Plugin } from 'vite'

const WORKER = 'service-worker.js'
const PAGE = 'index.html'

const digest = async (parts: readonly string[]): Promise<string> => {
  const bytes = new TextEncoder().encode(parts.join('\n'))
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return [...hash.slice(0, 8)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Diz ao service worker quais arquivos o build gerou, e que versão eles formam. */
export const offlineFiles = (): Plugin => {
  let publicDir = ''
  return {
    name: 'offline-files',
    apply: 'build',
    enforce: 'post',
    config: () => ({
      build: {
        rolldownOptions: {
          input: { index: PAGE, 'service-worker': 'src/app/service-worker.ts' },
          output: {
            // O endereço dele não pode mudar: é por ele que o navegador descobre a versão nova.
            entryFileNames: ({ name }) =>
              name === 'service-worker' ? WORKER : 'assets/[name]-[hash].js',
          },
        },
      },
    }),
    configResolved: (config) => {
      publicDir = config.publicDir
    },
    async generateBundle(_options, bundle) {
      const worker = bundle[WORKER]
      const page = bundle[PAGE]
      if (worker?.type !== 'chunk' || page?.type !== 'asset')
        throw new Error('O build não gerou a página ou o service worker')
      const fixed = await this.fs.readdir(publicDir)
      const contents = await Promise.all(
        fixed.map(async (name) =>
          String(await this.fs.readFile(`${publicDir}/${name}`, { encoding: 'utf8' })),
        ),
      )
      const generated = Object.keys(bundle).filter(
        (name) => name !== WORKER && name !== PAGE,
      )
      const app = {
        // O nome do que foi gerado já muda com o conteúdo. O do resto, não.
        version: await digest([
          worker.code,
          String(page.source),
          ...generated,
          ...fixed,
          ...contents,
        ]),
        files: ['./', ...generated, ...fixed],
      }
      worker.code = worker.code.replaceAll('__APP__', () => `(${JSON.stringify(app)})`)
    },
  }
}
