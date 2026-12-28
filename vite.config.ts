import { defineConfig } from 'vite'

// `pnpm dev:tailscale` publica esta porta em HTTPS na rede Tailscale. O WebRTC do
// Trystero exige HTTPS fora do localhost.
export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    allowedHosts: ['.ts.net'],
  },
})
