import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { server } from './server'

// O jsdom não implementa rolagem; o ScrollRestoration do router chama window.scrollTo a cada navegação.
window.scrollTo = () => {}
Element.prototype.scrollIntoView = function () {}
// O jsdom diz en-US; a interface padrão é pt-BR. Testes de idioma usam me.locale ou espionam navigator.language.
Object.defineProperty(navigator, 'language', { get: () => 'pt-BR', configurable: true })

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  server.resetHandlers()
  cleanup()
  document.cookie.split(';').forEach((c) => {
    const name = c.split('=')[0]?.trim()
    if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`
  })
})
afterAll(() => server.close())
