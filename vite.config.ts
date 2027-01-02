import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { offlineFiles } from './offline-files.ts'

/** O Datastar é uma cópia nossa, e não um pacote: o Vite não acha a licença dele sozinho. */
const datastarLicense = (): Plugin => ({
  name: 'datastar-license',
  apply: 'build',
  async generateBundle() {
    const source = await this.fs.readFile('src/vendor/datastar-LICENSE.txt')
    this.emitFile({ type: 'asset', fileName: 'datastar-LICENSE.txt', source })
  },
})

// `pnpm dev:tailscale` publica esta porta em HTTPS na rede Tailscale. O WebRTC do
// Trystero exige HTTPS fora do localhost.
export default defineConfig({
  // O site funciona em qualquer pasta, seja qual for o endereço em que for publicado.
  base: './',
  plugins: [datastarLicense(), offlineFiles()],
  // O texto das licenças de terceiros precisa acompanhar o código e as fontes deles no site.
  build: { license: { fileName: 'licenses.txt' } },
  // O leitor de código só é pedido ao usar. Descoberto nessa hora, o Vite recarregaria a página.
  optimizeDeps: { include: ['jsqr'] },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    allowedHosts: ['.ts.net'],
  },
  // O service worker só existe no build. Porta própria, para ele não assumir a do desenvolvimento.
  preview: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
    allowedHosts: ['.ts.net'],
  },
  // As partidas aleatórias levam um segundo, mas passam de cinco com a máquina ocupada.
  test: { testTimeout: 30_000 },
})
