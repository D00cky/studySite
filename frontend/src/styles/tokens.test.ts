/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// O vitest roda com `css: false`, então o CSS é lido do disco (import ?raw voltaria vazio).
const source = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8')

type Theme = 'dark' | 'light'

interface Block {
  selector: string
  media: string | null
  tokens: Array<[name: string, value: string]>
}

/** Blocos de custom properties de :root, com o @media que os envolve (um nível basta aqui). */
function blocks(css: string): Block[] {
  const out: Block[] = []
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const stack: string[] = []
  let buffer = ''
  for (const ch of clean) {
    if (ch === '{') {
      stack.push(buffer.trim())
      buffer = ''
    } else if (ch === '}') {
      const selector = stack.pop() ?? ''
      if (selector.includes(':root')) {
        const tokens = [...buffer.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, n, v]): [string, string] => [n, v.trim()])
        out.push({ selector: selector.replace(/\s+/g, ' '), media: stack.find((s) => s.startsWith('@media')) ?? null, tokens })
      }
      buffer = ''
    } else {
      buffer += ch
    }
  }
  return out
}

const all = blocks(source)
const isDarkBlock = (b: Block) => b.media === null && b.selector.includes('[data-theme="dark"]')
/** O claro é o padrão: `:root` puro ou `[data-theme="light"]`, fora de @media. */
const isLightBlock = (b: Block) => b.media === null && !isDarkBlock(b)
/** Fallback sem JS: `:root:not([data-theme])` dentro de prefers-color-scheme: dark. */
const isNoJsDarkBlock = (b: Block) => b.media !== null && /prefers-color-scheme:\s*dark/.test(b.media)

/** Tokens efetivos: o escuro é o padrão (claro) com as sobreposições de [data-theme="dark"]. */
function themeTokens(theme: Theme): Map<string, string> {
  const light = new Map(all.filter(isLightBlock).flatMap((b) => b.tokens))
  if (theme === 'light') return light
  return new Map([...light, ...all.filter(isDarkBlock).flatMap((b) => b.tokens)])
}

/** Resolve var(--x) encadeado e devolve a cor em hex; só hex é aceito (contraste calculável). */
function color(tokens: Map<string, string>, name: string): string {
  let value = tokens.get(name)
  for (let depth = 0; value?.startsWith('var('); depth++) {
    if (depth > 5) throw new Error(`var() circular em ${name}`)
    value = tokens.get(value.slice(4, -1).trim())
  }
  if (!value) throw new Error(`token ${name} ausente`)
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) throw new Error(`token ${name} precisa ser hex para calcular contraste: ${value}`)
  return value
}

function luminance(hex: string): number {
  const h = hex.length === 4 ? hex.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3') : hex
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Razão de contraste WCAG 2.x. */
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const STATUSES = ['not-started', 'exploring', 'practicing', 'evidence', 'demonstrated']
const AREAS = ['cs', 'se', 'cyber']

/** Os mesmos pares do contrast.mjs da direção B: [frente, fundo, mínimo, uso]. */
function pairs(): Array<[fg: string, bg: string, min: number, use: string]> {
  const p: Array<[string, string, number, string]> = []
  const bgs = ['--bg', '--surface', '--surface-2']
  for (const b of [...bgs, '--surface-3']) p.push(['--text', b, 4.5, 'texto'])
  for (const b of bgs) {
    p.push(['--muted', b, 4.5, 'texto secundário'], ['--comment', b, 4.5, 'comentário/meta'])
    p.push(['--accent', b, 4.5, 'link'], ['--accent-2', b, 4.5, 'texto de destaque'])
  }
  p.push(['--accent', '--accent-soft', 4.5, 'texto em fundo suave'])
  p.push(['--accent-2', '--accent-2-soft', 4.5, 'tag explorando'])
  p.push(['--accent-text', '--accent', 4.5, 'botão primário'])
  for (const t of ['warn', 'danger', 'success']) {
    p.push([`--${t}`, `--${t}-soft`, 4.5, `tag ${t}`], [`--${t}`, '--surface', 4.5, `texto ${t}`])
  }
  p.push(['--highlight-text', '--highlight', 4.5, 'marca-texto'], ['--text', '--highlight', 4.5, 'texto no marca-texto'])
  for (const b of bgs) {
    p.push(['--line', b, 3, 'borda de controle'], ['--control-border', b, 3, 'borda de controle'], ['--focus', b, 3, 'anel de foco'])
  }
  p.push(['--bar', '--track', 3, 'barra de progresso'], ['--bar', '--surface', 3, 'barra contra o painel'])
  // Cores de área: texto do chip sobre o fundo suave e faixa lateral do cartão de etapa (gráfica, ao lado do nome).
  for (const a of AREAS) {
    p.push([`--area-${a}`, `--area-${a}-soft`, 4.5, `chip de área ${a}`], [`--area-${a}`, '--surface', 3, `faixa de área ${a}`])
  }
  // Times: ícone da TeamTag (o texto da tag é --text).
  for (const t of ['red', 'blue']) {
    p.push([`--team-${t}`, '--surface', 3, `ícone do time ${t}`], [`--team-${t}`, '--surface-2', 3, `ícone do time ${t}`])
  }
  p.push(['--muted', '--surface-3', 4.5, 'metadado em chip ou code'], ['--focus', '--surface-3', 3, 'anel de foco em chip'])
  for (const s of STATUSES) {
    p.push([`--status-${s}-fg`, `--status-${s}-bg`, 4.5, `status ${s}: texto/ícone`])
    p.push([`--status-${s}-fg`, '--surface', 4.5, `status ${s}: ícone solto`])
    p.push([`--status-${s}-border`, '--surface', 3, `status ${s}: borda`])
  }
  return p
}

describe('tokens de cor', () => {
  it('calcula o contraste WCAG conhecido (preto/branco = 21:1)', () => {
    expect(contrast('#000000', '#fff')).toBeCloseTo(21, 5)
  })

  it('o claro é o padrão: :root sem data-theme recebe a paleta "Bancada" (grafite frio)', () => {
    const root = all.find((b) => b.media === null && /(^|,\s*):root(\s*,|$)/.test(b.selector) && b.tokens.some(([n]) => n === '--bg'))
    expect(root?.selector, 'bloco :root com --bg').toContain('[data-theme="light"]')
    expect(themeTokens('light').get('--bg')).toBe('#f5f6f8')
    expect(themeTokens('dark').get('--bg')).toBe('#12151b')
  })

  it('declara cada token uma única vez por tema', () => {
    for (const select of [isLightBlock, isDarkBlock]) {
      const names = all.filter(select).flatMap((b) => b.tokens.map(([n]) => n))
      const repeated = names.filter((n, i) => names.indexOf(n) !== i)
      expect(repeated).toEqual([])
    }
  })

  it('o fallback sem JS (prefers-color-scheme: dark) repete só valores do tema escuro', () => {
    const dark = themeTokens('dark')
    const noJs = all.filter(isNoJsDarkBlock).flatMap((b) => b.tokens)
    expect(noJs.length).toBeGreaterThan(0)
    for (const [name, value] of noJs) expect(value, name).toBe(dark.get(name))
  })

  describe.each<Theme>(['light', 'dark'])('tema %s', (theme) => {
    const tokens = themeTokens(theme)

    it.each(pairs())('%s sobre %s tem contraste mínimo de %s:1 (%s)', (fg, bg, min) => {
      const ratio = contrast(color(tokens, fg), color(tokens, bg))
      expect(ratio, `${fg} sobre ${bg} = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(min)
    })

    it('a escala do calendário sobe em degraus distinguíveis (≥ 1.35:1 entre vizinhos)', () => {
      const scale = ['--track', '--heat-1', '--heat-2', '--heat-3', '--bar'].map((n) => color(tokens, n))
      for (let i = 1; i < scale.length; i++) {
        const ratio = contrast(scale[i]!, scale[i - 1]!)
        expect(ratio, `degrau ${i} = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(1.35)
      }
    })

    if (theme === 'dark') {
      it('no escuro, o primeiro degrau do calendário se destaca do trilho (≥ 2.3:1)', () => {
        expect(contrast(color(tokens, '--heat-1'), color(tokens, '--track'))).toBeGreaterThanOrEqual(2.3)
      })
    }

    it('--control-border é a mesma cor de --line (borda de controle, ≥ 3:1)', () => {
      expect(tokens.get('--control-border')).toBe('var(--line)')
    })

    it('explorando e praticando têm cores próprias', () => {
      expect(color(tokens, '--status-exploring-fg')).not.toBe(color(tokens, '--status-practicing-fg'))
      expect(color(tokens, '--status-exploring-bg')).not.toBe(color(tokens, '--status-practicing-bg'))
    })

    it('define a escala de espaço, fonte e entrelinha', () => {
      for (let i = 1; i <= 6; i++) expect(tokens.has(`--space-${i}`), `--space-${i}`).toBe(true)
      // Escala ~1.2 sobre 16px (spec 3.3); nada abaixo de 0.8rem.
      const scale = { xs: '0.8125rem', sm: '0.875rem', base: '1rem', md: '1.125rem', lg: '1.3125rem', xl: '1.625rem' }
      for (const [step, expected] of Object.entries(scale)) {
        const value = tokens.get(`--text-${step}`)
        expect(value, `--text-${step}`).toBe(expected)
        expect(parseFloat(value!), `--text-${step} >= 0.8rem`).toBeGreaterThanOrEqual(0.8)
      }
      expect(tokens.get('--text-2xl'), '--text-2xl').toBe('clamp(1.75rem, 1.4rem + 1.4vw, 2.25rem)')
      for (const l of ['tight', 'snug', 'body']) expect(tokens.has(`--leading-${l}`), `--leading-${l}`).toBe(true)
      expect(tokens.get('--target-min')).toBe('2.75rem')
    })
  })

  it('a fonte é self-hosted: index.css importa os eixos de peso (normal e itálico) da Plus Jakarta Sans antes dos tokens', () => {
    const index = readFileSync(join(import.meta.dirname, 'index.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const imports = [...index.matchAll(/@import\s+"([^"]+)"/g)].map(([, path]) => path)
    expect(imports.slice(0, 2)).toEqual([
      '@fontsource-variable/plus-jakarta-sans/wght.css',
      '@fontsource-variable/plus-jakarta-sans/wght-italic.css',
    ])
    expect(imports.indexOf('./tokens.css')).toBeGreaterThan(1)
    expect(index).not.toMatch(/TODO/)
  })

  it('Inter e Source Serif 4 saíram: nem import em main.tsx/index.css nem dependência no package.json', () => {
    const main = readFileSync(join(import.meta.dirname, '..', 'main.tsx'), 'utf8')
    const index = readFileSync(join(import.meta.dirname, 'index.css'), 'utf8')
    const pkg = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    }
    for (const gone of ['@fontsource-variable/inter', '@fontsource-variable/source-serif-4']) {
      expect(main, gone).not.toContain(gone)
      expect(index, gone).not.toContain(gone)
      expect({ ...pkg.dependencies, ...pkg.devDependencies }, gone).not.toHaveProperty([gone])
    }
    expect(pkg.dependencies).toHaveProperty(['@fontsource-variable/plus-jakarta-sans'])
  })

  it('declara as famílias: uma sans para corpo e títulos (--font-display é apelido) e mono para código', () => {
    const tokens = themeTokens('light')
    expect(tokens.get('--font')).toMatch(/^"Plus Jakarta Sans Variable", system-ui/)
    expect(tokens.get('--font-display')).toBe('var(--font)')
    expect(tokens.get('--mono')).toMatch(/^"JetBrains Mono Variable"/)
  })
})
