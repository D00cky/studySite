// Idiomas da interface e a escolha sem login (preferência salva, depois o navegador).

export const LOCALES = ['pt-BR', 'en'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'pt-BR'

/** Nome de cada idioma escrito no próprio idioma (o seletor marca cada item com `lang`). */
export const LOCALE_NAMES: Record<Locale, string> = { 'pt-BR': 'Português', en: 'English' }

const KEY = 'studysite-locale'

export function isLocale(value: unknown): value is Locale {
  return value === 'pt-BR' || value === 'en'
}

/** Casa uma tag BCP 47 (en-GB, pt-PT...) com um idioma suportado; null se não houver. */
export function matchLocale(tag: string | null | undefined): Locale | null {
  const lower = tag?.toLowerCase() ?? ''
  if (lower === 'en' || lower.startsWith('en-')) return 'en'
  if (lower === 'pt' || lower.startsWith('pt-')) return 'pt-BR'
  return null
}

export function storedLocale(): Locale | null {
  try {
    const saved = localStorage.getItem(KEY)
    return isLocale(saved) ? saved : null
  } catch {
    return null // modo privado: sem armazenamento
  }
}

export function storeLocale(locale: Locale) {
  try {
    localStorage.setItem(KEY, locale)
  } catch {
    // sem persistência: vale só para esta visita
  }
}

/** Sem login: o que este navegador escolheu antes; senão o idioma do navegador; senão pt-BR. */
export function detectLocale(): Locale {
  return storedLocale() ?? matchLocale(typeof navigator === 'undefined' ? null : navigator.language) ?? DEFAULT_LOCALE
}
