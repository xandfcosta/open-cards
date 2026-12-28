import { defineConfig } from 'vitest/config'

// `pnpm dev:tailscale` publica esta porta em HTTPS na rede Tailscale. O WebRTC do
// Trystero exige HTTPS fora do localhost.
export default defineConfig({
  // O GitHub Pages publica em /open-cards/, e não na raiz do domínio.
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    allowedHosts: ['.ts.net'],
  },
  // As partidas aleatórias levam um segundo, mas passam de cinco com a máquina ocupada.
  test: { testTimeout: 30_000 },
})
