/// <reference types="vitest/config" />
import { rmSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * O worker do MSW mora em public/ para o `npm run dev:mock`, e o Vite copia public/ inteiro
 * para o dist. Fora do modo mock ele não tem uso em produção, então sai do dist no fim do build.
 */
export function dropMockWorker(): Plugin {
  let outDir = ''
  let mode = ''
  return {
    name: 'studysite:drop-mock-worker',
    apply: 'build',
    configResolved(config) {
      mode = config.mode
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      if (mode === 'mock') return
      rmSync(resolve(outDir, 'mockServiceWorker.js'), { force: true })
    },
  }
}

// A SPA fala com a API Spring pela mesma origem (proxy no dev), então cookies de
// sessão e CSRF funcionam sem CORS.
export default defineConfig({
  plugins: [react(), dropMockWorker()],
  build: {
    rolldownOptions: {
      output: {
        // Bibliotecas em chunks próprios: mudam pouco e ficam em cache entre deploys.
        advancedChunks: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/ },
            { name: 'query', test: /node_modules[\\/]@tanstack[\\/]/ },
            { name: 'markdown', test: /node_modules[\\/](react-markdown|remark-.*|rehype-.*|mdast-.*|micromark.*|unified|hast-.*|unist-.*|vfile.*|property-information|decode-named-character-reference|character-entities.*)[\\/]/ },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8080',
      '/actuator': 'http://localhost:8080',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
})
