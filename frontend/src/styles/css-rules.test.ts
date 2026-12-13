/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// O vitest roda com `css: false`, então o CSS é lido do disco (import ?raw voltaria vazio).
const dir = import.meta.dirname
const sheets = readdirSync(dir)
  .filter((f) => f.endsWith('.css'))
  .sort()
  .map((file) => ({ file, css: readFileSync(join(dir, file), 'utf8') }))

interface Rule {
  file: string
  selector: string
  atRules: string[]
  declarations: Array<[property: string, value: string]>
}

/** Parser mínimo: regras com seletor, a pilha de @media/@supports e as declarações. */
function parse(file: string, css: string): Rule[] {
  const rules: Rule[] = []
  const stack: string[] = []
  let buffer = ''
  for (const ch of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (ch === '{') {
      stack.push(buffer.trim())
      buffer = ''
    } else if (ch === '}') {
      const selector = stack.pop() ?? ''
      if (!selector.startsWith('@')) {
        const declarations = buffer
          .split(';')
          .map((d) => d.trim())
          .filter((d) => d.includes(':'))
          .map((d): [string, string] => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()])
        rules.push({ file, selector, atRules: stack.filter((s) => s.startsWith('@')), declarations })
      }
      buffer = ''
    } else {
      buffer += ch
    }
  }
  return rules
}

const rules = sheets.flatMap(({ file, css }) => parse(file, css))
const where = (r: Rule) => `${r.file}: ${r.atRules.join(' ')} ${r.selector}`.replace(/\s+/g, ' ')

const MIN_REM = 0.8
/** Tamanhos absolutos/relativos em rem (em tratado como rem: aproximação, sem herança). */
function sizesInRem(value: string): number[] {
  return [...value.matchAll(/(-?[\d.]+)(rem|em|px)\b/g)].map(([, n, unit]) => (unit === 'px' ? Number(n) / 16 : Number(n)))
}

const LOADER = /\.(loading|skeleton|spinner|loader)\b/
const isReducedMotion = (r: Rule) => r.atRules.some((a) => /prefers-reduced-motion:\s*reduce/.test(a))
const parts = (selector: string) => selector.split(',').map((s) => s.trim())

describe('regras de CSS', () => {
  it('encontra as folhas de estilo', () => {
    expect(sheets.length).toBeGreaterThan(0)
    expect(rules.length).toBeGreaterThan(50)
  })

  it('não usa font-size abaixo de 0.8rem', () => {
    const tooSmall = rules.flatMap((r) =>
      r.declarations
        .filter(([p, v]) => p === 'font-size' && sizesInRem(v).some((n) => n < MIN_REM))
        .map(([, v]) => `${where(r)} { font-size: ${v} }`),
    )
    expect(tooSmall).toEqual([])
  })

  it('cada estado de progresso tem a sua tag, com cor, fundo e borda do próprio token', () => {
    for (const s of ['not-started', 'exploring', 'practicing', 'evidence', 'demonstrated']) {
      const rule = rules.find((r) => r.file === 'components.css' && parts(r.selector).includes(`.tag.status-${s}`))
      expect(rule, `.tag.status-${s}`).toBeDefined()
      const decl = Object.fromEntries(rule!.declarations)
      expect(decl.color, `.tag.status-${s} color`).toBe(`var(--status-${s}-fg)`)
      expect(decl.background, `.tag.status-${s} background`).toBe(`var(--status-${s}-bg)`)
      expect(decl['border-color'], `.tag.status-${s} border-color`).toBe(`var(--status-${s}-border)`)
    }
  })

  describe('tipografia da direção B (base e componentes)', () => {
    const own = rules.filter((r) => r.file === 'base.css' || r.file === 'components.css')
    const fontOf = (selector: string) =>
      own
        .filter((r) => parts(r.selector).includes(selector))
        .flatMap((r) => r.declarations.filter(([p]) => p === 'font-family').map(([, v]) => v))
        .at(-1)

    it('corpo em --font e títulos h1/h2 em --font-display', () => {
      expect(fontOf('body')).toBe('var(--font)')
      expect(fontOf('h1')).toBe('var(--font-display)')
      expect(fontOf('h2')).toBe('var(--font-display)')
    })

    it('--mono só em código (code, pre, kbd, termos do kit, linguagem do bloco)', () => {
      const CODE = /\b(code|pre|kbd)\b|\.kit-term\b|\.code-lang\b|\.hljs/
      const offenders = own
        .filter((r) => r.declarations.some(([p, v]) => (p === 'font-family' || p === 'font') && v.includes('var(--mono)')))
        .flatMap((r) => parts(r.selector).filter((s) => !CODE.test(s)).map((s) => `${r.file}: ${s}`))
      expect(offenders).toEqual([])
    })

    it('campos de escrita longa usam a fonte do corpo', () => {
      for (const s of ['input', 'textarea', '.editor-frame textarea']) {
        const f = fontOf(s)
        expect(f === undefined || f === 'var(--font)' || f === 'inherit', `${s}: ${f}`).toBe(true)
      }
    })

    it('só o botão primário tem fundo sólido; secundário e discreto são contornados com --line', () => {
      for (const s of ['.button-secondary', '.button-quiet']) {
        const decl = Object.fromEntries(own.filter((r) => parts(r.selector).includes(s)).flatMap((r) => r.declarations))
        expect(decl.background, `${s} background`).toBe('transparent')
        expect(decl['border-color'], `${s} border-color`).toBe('var(--line)')
      }
      const badge = Object.fromEntries(own.filter((r) => parts(r.selector).includes('.kit-badge')).flatMap((r) => r.declarations))
      expect(badge.background, '.kit-badge não compete com o botão').not.toBe('var(--accent)')
    })
  })

  it('só loaders animam sem fim, e eles param sob prefers-reduced-motion', () => {
    // Seletores de loader que o bloco de movimento reduzido desliga explicitamente.
    const stopped = new Set(
      rules
        .filter((r) => isReducedMotion(r) && r.declarations.some(([p, v]) => p === 'animation' && v === 'none'))
        .flatMap((r) => parts(r.selector)),
    )
    const offenders = rules
      .filter((r) => !isReducedMotion(r) && r.declarations.some(([p, v]) => p.startsWith('animation') && /\binfinite\b/.test(v)))
      .flatMap((r) =>
        parts(r.selector)
          .filter((s) => !LOADER.test(s) || !stopped.has(s))
          .map((s) => `${r.file}: ${s} ${LOADER.test(s) ? '(loader sem prefers-reduced-motion)' : '(não é loader)'}`),
      )
    expect(offenders).toEqual([])
  })

  /** Declarações (última vence) das regras sem @media de um arquivo que contêm o seletor. */
  const declsOf = (file: string, selector: string) =>
    Object.fromEntries(
      rules.filter((r) => r.file === file && r.atRules.length === 0 && parts(r.selector).includes(selector)).flatMap((r) => r.declarations),
    )

  it('código sem ligaduras: -> e != aparecem como foram digitados', () => {
    for (const s of ['code', 'pre', 'kbd']) {
      expect(declsOf('base.css', s)['font-variant-ligatures'], s).toBe('none')
    }
  })

  it('na comparação de linguagens, código e saída esperada rolam na horizontal sem quebrar linha', () => {
    for (const s of ['.compare-output pre', '.compare-column pre']) {
      const decl = declsOf('languages.css', s)
      expect(decl['white-space'], `${s} white-space`).toBe('pre')
      expect(decl['overflow-x'], `${s} overflow-x`).toBe('auto')
    }
  })

  it('tempo por tópico: o valor cabe inteiro e os nomes quebram em até 2 linhas, sem reticências numa linha só', () => {
    // As colunas ficam na lista e cada linha herda (subgrid): o max-content vale para todas, as barras alinham.
    expect(declsOf('progress.css', '.topic-time')['grid-template-columns']).toBe('minmax(0, 1fr) 5rem max-content')
    const li = declsOf('progress.css', '.topic-time li')
    expect(li['grid-template-columns']).toBe('subgrid')
    expect(li['grid-column']).toBe('1 / -1')
    const value = declsOf('progress.css', '.topic-time-value')
    expect(value['white-space']).toBe('nowrap')
    expect(value['text-align']).toBe('right')
    for (const s of ['.topic-time li a', '.stage-progress-title']) {
      const decl = declsOf('progress.css', s)
      expect(decl['white-space'], `${s} white-space`).toBeUndefined()
      expect(decl['-webkit-line-clamp'], `${s} line-clamp`).toBe('2')
    }
  })

  it('tags de time não parecem status: cantos pequenos, fundo transparente, sem borda, texto em --text e ícone na cor do time', () => {
    for (const team of ['red', 'blue']) {
      const decl = declsOf('components.css', `.tag.team-${team}`)
      expect(decl['border-radius'], team).toBe('var(--radius-sm)')
      expect(decl.background, team).toBe('transparent')
      expect(decl.border, team).toBe('0')
      expect(decl['border-left'], `${team}: sem a faixa que parecia um "(" solto`).toBeUndefined()
      expect(decl.color, team).toBe('var(--text)')
      expect(declsOf('components.css', `.tag.team-${team} .team-icon`).color, team).toBe(`var(--team-${team})`)
    }
  })

  it('só pesos 400, 500, 600, 700 e 800 (nada de 550/650/750)', () => {
    const allowed = new Set(['400', '500', '600', '700', '800', 'inherit', 'normal'])
    const offenders = rules.flatMap((r) =>
      r.declarations.filter(([p, v]) => p === 'font-weight' && !allowed.has(v)).map(([, v]) => `${where(r)} { font-weight: ${v} }`),
    )
    expect(offenders).toEqual([])
  })

  it('números de destaque são tabulares e em peso 700 (home, progresso, relógio do foco, trilha)', () => {
    const numbers: Array<[file: string, selector: string]> = [
      ['home.css', '.big-stat .num'],
      ['home.css', '.stat strong'],
      ['home.css', '.count-n'],
      ['progress.css', '.calendar-summary strong'],
      ['focus.css', '.focus-time'],
      ['roadmap.css', '.trail-stage-meta'],
    ]
    for (const [file, selector] of numbers) {
      const decl = declsOf(file, selector)
      expect(decl['font-variant-numeric'], `${selector} tabular`).toContain('tabular-nums')
      if (selector !== '.trail-stage-meta') expect(decl['font-weight'], `${selector} peso`).toBe('700')
    }
  })

  it('a próxima ação não sobrepõe marca-texto ao code: o destaque vem do tamanho e do peso', () => {
    const mark = declsOf('home.css', '.next-title mark')
    expect(mark.background).toBe('none')
    expect(mark.color).toBe('inherit')
  })

  describe('Trilha do roadmap', () => {
    const roadmap = rules.filter((r) => r.file === 'roadmap.css')
    const inMedia = (r: Rule, media: RegExp) => r.atRules.some((a) => media.test(a))
    const WIDE = /min-width:\s*56rem/

    it('a <ul> única de tópicos só vira display: contents na tela larga (grid ímpar/par em volta do cartão)', () => {
      const contents = roadmap.filter((r) => parts(r.selector).includes('.trail-topics') && r.declarations.some(([p, v]) => p === 'display' && v === 'contents'))
      expect(contents.length).toBeGreaterThan(0)
      for (const r of contents) expect(inMedia(r, WIDE), where(r)).toBe(true)
      const odd = roadmap.find((r) => inMedia(r, WIDE) && parts(r.selector).some((sel) => /\.trail-topics > li:nth-child\(odd\)/.test(sel)))
      const even = roadmap.find((r) => inMedia(r, WIDE) && parts(r.selector).some((sel) => /\.trail-topics > li:nth-child\(even\)/.test(sel)))
      expect(Object.fromEntries(odd?.declarations ?? [])['grid-column']).toBe('1')
      expect(Object.fromEntries(even?.declarations ?? [])['grid-column']).toBe('3')
    })

    it('ramos ficam fora da espinha: nenhuma regra desenha espinha (::before) em ramos', () => {
      const offenders = roadmap
        .flatMap((r) => parts(r.selector))
        .filter((sel) => /\.(trail-branches|branch-grid|branch-card)[^,]*::before/.test(sel) || /\.trail-branches\b/.test(sel))
      expect(offenders).toEqual([])
    })

    it('a espinha do tronco é sólida e o círculo do número fica sobre ela (sem a bolinha ::before do cartão)', () => {
      expect(declsOf('roadmap.css', '.trail::before')['border-left']).toMatch(/^2px solid /)
      expect(roadmap.some((r) => parts(r.selector).includes('.trail-stage-node::before'))).toBe(false)
    })

    it('nó de tópico: grid de duas linhas, min-height ≥ 3.5rem e borda esquerda de 3px na cor do status', () => {
      const topic = declsOf('roadmap.css', '.trail-topic')
      expect(topic.display).toBe('grid')
      expect(sizesInRem(topic['min-height'] ?? '0')[0]).toBeGreaterThanOrEqual(3.5)
      expect(topic['border-left-width']).toBe('3px')
      for (const s of ['not-started', 'exploring', 'practicing', 'evidence', 'demonstrated']) {
        expect(declsOf('roadmap.css', `.trail-topic.status-${s}`)['border-left-color'], s).toBe(`var(--status-${s}-border)`)
      }
    })

    it('cartão de etapa: faixa esquerda de 4px na cor da área, --shadow-2 e --radius', () => {
      const node = declsOf('roadmap.css', '.trail-stage-node')
      expect(node['border-left']).toBe('4px solid var(--stage-area)')
      expect(node['box-shadow']).toBe('var(--shadow-2)')
      expect(node['border-radius']).toBe('var(--radius)')
      for (const area of ['cs', 'se', 'cyber']) {
        expect(declsOf('roadmap.css', `.area-${area}`)['--stage-area'], area).toBe(`var(--area-${area})`)
      }
    })

    it('alvos de toque: toggle de etapa e abas de área com --target-min; abas roláveis numa linha no celular', () => {
      expect(declsOf('roadmap.css', '.trail-toggle')['min-height']).toBe('var(--target-min)')
      expect(declsOf('roadmap.css', '.area-tabs button')['min-height']).toBe('var(--target-min)')
      const tabs = declsOf('roadmap.css', '.area-tabs')
      expect(tabs['flex-wrap']).toBe('nowrap')
      expect(tabs['overflow-x']).toBe('auto')
    })

    it('sem transform no hover do nó de tópico (só sombra)', () => {
      const hover = roadmap.filter((r) => parts(r.selector).some((sel) => sel.startsWith('.trail-topic:hover')))
      expect(hover.length).toBeGreaterThan(0)
      for (const r of hover) expect(r.declarations.map(([p]) => p), where(r)).not.toContain('transform')
    })
  })

  it('o título da toolchain na trilha não fica menor que o corpo', () => {
    expect(declsOf('languages.css', '.track-toolchain h2')['font-size']).toBe('var(--text-md)')
  })

  it('na home larga, o card da próxima ação não estica até a altura da coluna lateral', () => {
    const next = rules.filter((r) => r.file === 'home.css' && parts(r.selector).includes('.home-next'))
    const alignSelf = next.flatMap((r) => r.declarations.filter(([p]) => p === 'align-self').map(([, v]) => v))
    expect(alignSelf).not.toContain('stretch')
    expect(alignSelf).toContain('start')
  })
})
