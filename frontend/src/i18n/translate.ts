// Tradução pura (sem React): busca, plural por Intl.PluralRules e interpolação de {vars}.
import { lookup } from './catalog'
import { DEFAULT_LOCALE, type Locale } from './locales'

export type Vars = Record<string, string | number>

const pluralRules = new Map<Locale, Intl.PluralRules>()
const numberFormats = new Map<Locale, Intl.NumberFormat>()

function plural(locale: Locale, n: number) {
  // O CLDR do pt põe o 0 em "one" ("0 minuto"); no Brasil a interface escreve "0 minutos".
  if (n === 0 && locale === 'pt-BR') return 'other'
  let rules = pluralRules.get(locale)
  if (!rules) pluralRules.set(locale, (rules = new Intl.PluralRules(locale)))
  return rules.select(n)
}

export function formatNumberIn(locale: Locale, n: number) {
  let format = numberFormats.get(locale)
  if (!format) numberFormats.set(locale, (format = new Intl.NumberFormat(locale)))
  return format.format(n)
}

/**
 * Mensagem crua da chave no idioma, já com o plural escolhido quando há `count` numérico:
 * tenta `chave_<categoria>` (one, other, many...), depois `chave_other`, depois `chave`.
 * Falta no idioma cai no pt-BR; falta em tudo devolve undefined.
 */
export function message(locale: Locale, key: string, count?: unknown): string | undefined {
  for (const l of locale === DEFAULT_LOCALE ? [locale] : [locale, DEFAULT_LOCALE]) {
    if (typeof count === 'number') {
      const found = lookup(l, `${key}_${plural(l, count)}`) ?? lookup(l, `${key}_other`)
      if (found !== undefined) return found
    }
    const found = lookup(l, key)
    if (found !== undefined) return found
  }
  return undefined
}

/** Divide o modelo em texto e nomes de placeholder: "a {x} b" vira ["a ", {name: "x"}, " b"]. */
export function parts(template: string): (string | { name: string })[] {
  return template.split(/(\{\w+\})/).filter(Boolean).map((p) => (/^\{\w+\}$/.test(p) ? { name: p.slice(1, -1) } : p))
}

/** Texto final. Números entram formatados no idioma (1.200 / 1,200); chave ausente volta como está. */
export function translate(locale: Locale, key: string, vars: Vars = {}): string {
  const template = message(locale, key, vars.count)
  if (template === undefined) {
    if (import.meta.env.DEV && import.meta.env.MODE !== 'test') console.warn(`[i18n] chave ausente: ${key}`)
    return key
  }
  return parts(template)
    .map((p) => {
      if (typeof p === 'string') return p
      const v = vars[p.name]
      if (v === undefined) return `{${p.name}}`
      return typeof v === 'number' ? formatNumberIn(locale, v) : v
    })
    .join('')
}
