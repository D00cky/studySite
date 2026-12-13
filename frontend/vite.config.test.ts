import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { dropMockWorker } from './vite.config.ts'

/** Simula o fim de um build: grava o worker no outDir e roda os ganchos do plugin. */
function buildWith(mode: string) {
  const outDir = mkdtempSync(join(tmpdir(), 'studysite-dist-'))
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'mockServiceWorker.js'), '// msw')
  writeFileSync(join(outDir, 'index.html'), '<!doctype html>')
  const plugin = dropMockWorker()
  ;(plugin.configResolved as (c: unknown) => void)({ mode, root: '/', build: { outDir } })
  ;(plugin.closeBundle as () => void)()
  return outDir
}

describe('build de produção', () => {
  it('não leva o mockServiceWorker.js para o dist', () => {
    const out = buildWith('production')
    expect(existsSync(join(out, 'mockServiceWorker.js'))).toBe(false)
    expect(existsSync(join(out, 'index.html'))).toBe(true)
  })

  it('no modo mock o worker fica', () => {
    expect(existsSync(join(buildWith('mock'), 'mockServiceWorker.js'))).toBe(true)
  })
})
