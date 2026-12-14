/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const src = join(import.meta.dirname, '..')
const tsxFiles = (readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx'))
const inlineStyles = tsxFiles.flatMap((file) =>
  [...readFileSync(join(src, file), 'utf8').matchAll(/style=\{\{/g)].map(() => file),
)

describe('estilos inline', () => {
  // Zero style={{ }}: valores fixos vão em classes e tokens; valores dinâmicos (barras,
  // medidores) vão em atributos de SVG ou data-*.
  it('nenhum style={{ }} em src/**/*.tsx', () => {
    expect(inlineStyles).toEqual([])
  })
})
