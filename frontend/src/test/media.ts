import { vi } from 'vitest'

/**
 * O jsdom não implementa matchMedia. Simula a largura da tela para as queries
 * (min-width: …) usadas pelos componentes: `wide` decide se elas casam. Desfaça com
 * vi.unstubAllGlobals() no afterEach.
 */
export function screenWidth(wide: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width') ? wide : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}
