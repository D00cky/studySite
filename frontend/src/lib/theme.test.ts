import { afterEach, describe, expect, it, vi } from 'vitest'
import { storedTheme } from './theme'

/** Simula prefers-color-scheme; o jsdom não implementa matchMedia. */
function prefersDark(dark: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: dark && query === '(prefers-color-scheme: dark)',
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }))
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('tema inicial', () => {
  it('sem preferência salva, segue o sistema escuro', () => {
    prefersDark(true)
    expect(storedTheme()).toBe('dark')
  })

  it('sem preferência salva e com o sistema claro, usa o claro', () => {
    prefersDark(false)
    expect(storedTheme()).toBe('light')
  })

  it('sem preferência salva e sem matchMedia, o claro é o padrão', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(storedTheme()).toBe('light')
  })

  it('a preferência salva vale mais que o sistema', () => {
    prefersDark(true)
    localStorage.setItem('studysite-theme', 'light')
    expect(storedTheme()).toBe('light')
    prefersDark(false)
    localStorage.setItem('studysite-theme', 'dark')
    expect(storedTheme()).toBe('dark')
  })
})
