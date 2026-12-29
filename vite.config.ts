import { defineConfig } from 'vitest/config'
import { offlineFiles } from './offline-files.ts'

// `pnpm dev:tailscale` publica esta porta em HTTPS na rede Tailscale. O WebRTC do
// Trystero exige HTTPS fora do localhost.
export default defineConfig({
  // O site funciona em qualquer pasta, seja qual for o endereço em que for publicado.
  base: './',
  plugins: [offlineFiles()],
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
