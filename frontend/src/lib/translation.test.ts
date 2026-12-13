import { describe, expect, it } from 'vitest'
import type { Translation } from '../api/types'
import { summarizeTranslation } from './translation'

const tr = (status: Translation['status']): { translation: Translation } => ({ translation: { lang: 'en', status } })

describe('summarizeTranslation', () => {
  it('lista toda no mesmo status pendente: um aviso no topo e nenhum selo por item', () => {
    const items = [tr('missing'), tr('missing'), tr('missing')]
    const s = summarizeTranslation(items)
    expect(s.notice).toBe('missing')
    expect(items.map((i) => s.badgeFor(i.translation))).toEqual([false, false, false])
  })

  it('a maioria vira o aviso; só quem foge dela leva selo', () => {
    const items = [tr('missing'), tr('draft'), tr('missing'), tr('reviewed'), tr('missing')]
    const s = summarizeTranslation(items)
    expect(s.notice).toBe('missing')
    expect(items.map((i) => s.badgeFor(i.translation))).toEqual([false, true, false, false, false])
    // Empate (metade) não é maioria: cada um com o seu selo.
    expect(summarizeTranslation([tr('missing'), tr('missing'), tr('reviewed'), tr('source')]).notice).toBeNull()
  })

  it('sem maioria pendente (ou com um item só), nada de aviso: cada item leva o próprio selo', () => {
    const mixed = summarizeTranslation([tr('missing'), tr('draft'), tr('source')])
    expect(mixed.notice).toBeNull()
    expect(mixed.badgeFor({ lang: 'en', status: 'draft' })).toBe(true)
    expect(summarizeTranslation([tr('missing')]).notice).toBeNull()
  })

  it('source e reviewed nunca geram aviso nem selo; pt-BR também não', () => {
    const s = summarizeTranslation([tr('reviewed'), tr('reviewed'), tr('source')])
    expect(s.notice).toBeNull()
    expect(s.badgeFor({ lang: 'en', status: 'reviewed' })).toBe(false)
    expect(summarizeTranslation([]).notice).toBeNull()
  })

  it('suppress (tópico inteiro sem tradução): nem aviso nem selos', () => {
    const s = summarizeTranslation([tr('missing'), tr('draft')], { suppress: true })
    expect(s.notice).toBeNull()
    expect(s.badgeFor({ lang: 'en', status: 'draft' })).toBe(false)
  })
})
