import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const expressServer = 'http://127.0.0.1:4004'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 3000,
    proxy: {
      '/api': expressServer,
      '/login': expressServer,
      '/callback': expressServer,
      '/pizza': expressServer,
      '/socket.io': { target: expressServer, ws: true }
    }
  },
  build: {
    outDir: 'build'
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/testSetup.js'
  }
})
