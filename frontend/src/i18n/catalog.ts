// Catálogo de mensagens: messages/<locale>/<namespace>.json, carregado no build pelo Vite.
import { LOCALES, type Locale } from './locales'

export type Messages = { [key: string]: string | Messages }

const files = import.meta.glob<Messages>('./messages/*/*.json', { eager: true, import: 'default' })

export const catalogs = Object.fromEntries(LOCALES.map((l) => [l, {} as Record<string, Messages>])) as Record<
  Locale,
  Record<string, Messages>
>

for (const [path, messages] of Object.entries(files)) {
  const [, locale, ns] = /\.\/messages\/([^/]+)\/([^/]+)\.json$/.exec(path) ?? []
  if (locale && ns && (LOCALES as readonly string[]).includes(locale)) catalogs[locale as Locale][ns] = messages
}

/** Namespaces conhecidos (os do idioma padrão; catalog.test.ts garante paridade com os demais). */
export const NAMESPACES = Object.keys(catalogs['pt-BR']).sort()

/** Achata objetos aninhados em chaves com ponto: { nav: { home } } vira "nav.home". */
export function flatten(messages: Messages | undefined, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(messages ?? {})) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') out[path] = value
    else Object.assign(out, flatten(value, path))
  }
  return out
}

/** Busca "ns.a.b" no catálogo do idioma; undefined se faltar. */
export function lookup(locale: Locale, key: string): string | undefined {
  let node: string | Messages | undefined = catalogs[locale]
  for (const part of key.split('.')) {
    if (node === undefined || typeof node === 'string') return undefined
    node = node[part]
  }
  return typeof node === 'string' ? node : undefined
}
