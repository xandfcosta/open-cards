import { defineConfig } from 'vitest/config'

// Fora do `pnpm verify`: precisa de um Chromium instalado, e a mesa usa servidores públicos.
export default defineConfig({
  test: {
    include: ['e2e/**/*.flow.ts'],
    globalSetup: 'e2e/server.ts',
    testTimeout: 240_000,
    hookTimeout: 30_000,
    // O motor responde na hora, e a tela conta depois: cada conferência se repete até bater.
    expect: { poll: { timeout: 15_000, interval: 100 } },
    // Vários navegadores ao mesmo tempo atrasam as animações que os fluxos esperam.
    fileParallelism: false,
  },
})
