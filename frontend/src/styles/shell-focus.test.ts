/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Direção B no shell e no pomodoro: marca em serifa, mono só em código, sem floreios de terminal.
const read = (f: string) => readFileSync(join(import.meta.dirname, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const shell = read('shell.css')
const focus = read('focus.css')

/** Declarações de todas as regras cujo seletor (em qualquer parte da lista) é exatamente `selector`. */
function decls(css: string, selector: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!sel.split(',').map((s) => s.trim()).includes(selector)) continue
    for (const d of body.split(';')) {
      const i = d.indexOf(':')
      if (i > 0) out[d.slice(0, i).trim()] = d.slice(i + 1).trim()
    }
  }
  return out
}

describe('shell.css e focus.css na direção B', () => {
  it('a marca usa --font-display e não tem cursor piscando', () => {
    expect(decls(shell, '.brand')['font-family']).toBe('var(--font-display)')
    expect(shell).not.toMatch(/\.brand::after/)
    expect(shell).not.toMatch(/▍/)
  })

  it('sem glifos de terminal (./, ❯, ≡, ⎇, $, ▶) em content', () => {
    const contents = [...(shell + focus).matchAll(/content:\s*([^;]+);/g)].map(([, v]) => v)
    expect(contents.filter((v) => /\.\/|❯|≡|⎇|\$ |▶/.test(v))).toEqual([])
  })

  it('mono só em código: nada de --mono no shell nem no pomodoro', () => {
    const offenders = [...(shell + focus).matchAll(/([^{}]+)\{([^{}]*var\(--mono\)[^{}]*)\}/g)].map(([, sel]) => sel.trim())
    expect(offenders.filter((sel) => !/\b(code|pre|kbd)\b/.test(sel))).toEqual([])
  })

  it('cartão de login, paleta e pomodoro usam --shadow-2 e --radius-lg, sem --glow nem rgba pesado', () => {
    for (const [css, sel] of [[shell, '.auth-card'], [shell, '.palette']] as const) {
      const d = decls(css, sel)
      expect(d['box-shadow'], `${sel} box-shadow`).toBe('var(--shadow-2)')
      expect(d['border-radius'], `${sel} border-radius`).toBe('var(--radius-lg)')
    }
    expect(shell + focus).not.toMatch(/--glow/)
    expect(shell + focus).not.toMatch(/rgba\(0, 0, 0, 0\.(3|4|5)/)
  })

  it('o relógio do foco usa --font-display com algarismos tabulares', () => {
    const d = decls(focus, '.focus-time')
    expect(d['font-family']).toBe('var(--font-display)')
    expect(d['font-variant-numeric']).toBe('tabular-nums')
  })

  it('o menu compacto vale só abaixo de 60rem', () => {
    expect(shell).toMatch(/@media \(min-width: 60rem\)/)
    expect(shell).not.toMatch(/7[34](\.99)?rem/)
  })

  it('o foco do teclado não fica escondido sob o cabeçalho fixo', () => {
    expect(decls(shell, 'html')['scroll-padding-top']).toBeDefined()
  })

  it('o pomodoro não flutua sobre o conteúdo (vive no cabeçalho, sem position fixed)', () => {
    expect(decls(focus, '.focus-dock').position).toBeUndefined()
    expect(focus).not.toMatch(/position:\s*fixed/)
    // Sem espaço reservado no fim da página: não há mais nada por cima dele.
    expect(focus).not.toMatch(/\.page\s*\{/)
  })

  it('no celular o picker do foco cabe numa faixa curta: legenda só para leitor de tela e sem a dica', () => {
    const narrow = [...focus.matchAll(/@media \(max-width: 29\.99rem\) \{([\s\S]*?)\n\}/g)].map(([, body]) => body).join('\n')
    expect(decls(narrow, '.focus-dock legend')).toMatchObject({ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' })
    expect(decls(narrow, '.focus-hint').display).toBe('none')
  })

  it('o item ativo do menu tem fundo --accent-soft e texto --accent, sem sublinhado', () => {
    const d = decls(shell, '.nav-list a.active')
    expect(d.background).toBe('var(--accent-soft)')
    expect(d.color).toBe('var(--accent)')
    expect(d['box-shadow']).toBeUndefined()
    expect(decls(shell, '.nav-list a')['font-weight']).toBe('600')
  })

  it('o cabeçalho é translúcido com desfoque e os botões dele ganham fundo --surface-2, mantendo a borda --line', () => {
    const header = decls(shell, '.site-header')
    expect(header.background).toBe('color-mix(in srgb, var(--surface) 92%, transparent)')
    expect(header['backdrop-filter']).toBe('blur(8px)')
    for (const sel of ['.search-trigger', '.language-trigger', '.theme-toggle']) {
      expect(decls(shell, sel).background, sel).toBe('var(--surface-2)')
      expect(decls(shell, sel)['border-color'], sel).toBe('var(--line)')
    }
  })

  it('"Buscar" no cabeçalho usa --text, como Foco e Menu', () => {
    expect(decls(shell, '.search-trigger').color).toBe('var(--text)')
  })
})
