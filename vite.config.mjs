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
      '/ws': { target: expressServer, ws: true },
      // Uploaded pictures live in the deployed site's bucket.
      '/uploads': { target: 'https://deskjockey.anthonygnl.com', changeOrigin: true }
    }
  },
  build: {
    outDir: 'build'
  },
  test: {
    environment: 'jsdom',
    // The infra tests bundle the Lambdas with esbuild.
    testTimeout: 60_000,
    setupFiles: './src/testSetup.js'
  }
})
