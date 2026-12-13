import { describe, expect, it } from 'vitest'
import { catalogs, flatten, NAMESPACES } from './catalog'
import { LOCALES } from './locales'

// Paridade entre idiomas: toda chave e todo placeholder {x} existe nos dois catálogos.
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('catálogo de mensagens', () => {
  it('cada idioma tem os mesmos namespaces', () => {
    for (const locale of LOCALES) {
      expect(Object.keys(catalogs[locale]).sort(), locale).toEqual([...NAMESPACES].sort())
    }
    // namespaces mínimos: shell e compartilhado, mais um por feature
    expect(NAMESPACES).toEqual(expect.arrayContaining(['app', 'common', 'auth', 'home', 'topic']))
  })

  it('cada namespace tem as mesmas chaves em pt-BR e en', () => {
    for (const ns of NAMESPACES) {
      const pt = Object.keys(flatten(catalogs['pt-BR'][ns])).sort()
      const en = Object.keys(flatten(catalogs.en[ns])).sort()
      expect(en, `namespace ${ns}`).toEqual(pt)
    }
  })

  it('placeholders iguais em cada chave', () => {
    for (const ns of NAMESPACES) {
      const pt = flatten(catalogs['pt-BR'][ns])
      const en = flatten(catalogs.en[ns])
      for (const key of Object.keys(pt)) {
        expect(placeholders(en[key] ?? ''), `${ns}.${key}`).toEqual(placeholders(pt[key]))
      }
    }
  })

  it('plural com _one também tem _other, e nenhum valor fica vazio', () => {
    for (const locale of LOCALES) {
      for (const ns of NAMESPACES) {
        const flat = flatten(catalogs[locale][ns])
        for (const [key, value] of Object.entries(flat)) {
          expect(value.trim(), `${locale} ${ns}.${key}`).not.toBe('')
          if (key.endsWith('_one')) expect(flat[key.replace(/_one$/, '_other')], `${locale} ${ns}.${key}`).toBeDefined()
        }
      }
    }
  })

  it('o shell já está nos dois idiomas', () => {
    expect(flatten(catalogs.en.app)['nav.home']).toBe('Home')
    expect(flatten(catalogs['pt-BR'].app)['nav.home']).toBe('Início')
  })
})
