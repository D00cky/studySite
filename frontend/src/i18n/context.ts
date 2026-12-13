import { createContext } from 'react'
import { DEFAULT_LOCALE, type Locale } from './locales'

export interface I18nState {
  locale: Locale
  /** Troca o idioma: salva neste navegador e, com login, grava no perfil (PATCH /api/auth/me). */
  setLocale: (locale: Locale) => void
  /** Há uma troca de idioma esperando o PATCH do perfil (o locale atual é o otimista). */
  switching?: boolean
}

// Sem provider (testes de componente isolado): pt-BR e troca sem efeito.
export const I18nContext = createContext<I18nState>({ locale: DEFAULT_LOCALE, setLocale: () => {} })
