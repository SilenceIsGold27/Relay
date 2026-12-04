import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    watch: { usePolling: true },
    proxy: {
      '/api/ws': {
        target: process.env.API_PROXY_TARGET || 'http://localhost:8080',
        ws: true,
        // Keep the browser host and origin available for the backend's origin check.
        changeOrigin: false,
      },
      '/api': {
        target: process.env.API_PROXY_TARGET || 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
})
