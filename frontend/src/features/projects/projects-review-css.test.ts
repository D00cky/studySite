/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// O vitest roda com `css: false`, então a folha é lida do disco.
const css = readFileSync(join(import.meta.dirname, '../../styles/projects-review.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({
  selectors: selector.split(',').map((s) => s.trim()),
  body,
}))
const bodyOf = (selector: string) => rules.filter((r) => r.selectors.includes(selector)).map((r) => r.body).join(';')

describe('projects-review.css — direção B', () => {
  it('card de projeto levanta com --shadow-2, sem --glow', () => {
    expect(bodyOf('.project-card:hover')).toContain('var(--shadow-2)')
    expect(css).not.toContain('var(--glow)')
  })

  it('arquivo e rodapé do card sem fonte mono', () => {
    expect(bodyOf('.project-card-file')).not.toContain('--mono')
    expect(bodyOf('.project-card-foot')).not.toContain('--mono')
    expect(css).not.toContain('var(--mono)')
  })

  it('espaçamento (margin, padding, gap) só com --space-*', () => {
    const raw = [...css.matchAll(/\b(margin[\w-]*|padding[\w-]*|gap)\s*:\s*([^;}]+)/g)]
      .filter(([, , value]) => /\d+(\.\d+)?(rem|em|px)\b/.test(value.replace(/var\([^)]*\)/g, '')))
      .map(([decl]) => decl.trim())
    expect(raw).toEqual([])
  })

  it('o ícone das tags de revisão tem tamanho próprio', () => {
    expect(bodyOf('.review-icon')).toMatch(/width/)
  })
})
