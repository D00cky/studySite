import { Fragment, createElement, useContext, useMemo, type ReactNode } from 'react'
import { I18nContext } from './context'
import { formatNumberIn, message, parts, translate, type Vars } from './translate'

export interface TFunction {
  /** Texto da chave "namespace.chave", com {vars}; `count` numérico escolhe o plural. */
  (key: string, vars?: Vars): string
  /** Igual, mas cada {var} pode ser um elemento React (ex.: <code>, <Link>). */
  rich: (key: string, vars: Record<string, ReactNode>) => ReactNode
}

export function useLocale() {
  return useContext(I18nContext)
}

export function useT(): TFunction {
  const { locale } = useContext(I18nContext)
  return useMemo(() => {
    const rich = (key: string, vars: Record<string, ReactNode>): ReactNode => {
      const template = message(locale, key, vars.count)
      if (template === undefined) return key
      return parts(template).map((p, i) => {
        if (typeof p === 'string') return p
        const v = vars[p.name]
        return createElement(Fragment, { key: i }, typeof v === 'number' ? formatNumberIn(locale, v) : v)
      })
    }
    return Object.assign((key: string, vars?: Vars) => translate(locale, key, vars), { rich })
  }, [locale])
}

/** Datas, números e tempo relativo no idioma atual (Intl). */
export function useFormat() {
  const { locale } = useContext(I18nContext)
  return useMemo(
    () => ({
      date: (value: Date | string | number, options?: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(locale, options).format(typeof value === 'string' ? new Date(value) : value),
      number: (value: number, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale, options).format(value),
      relative: (value: number, unit: Intl.RelativeTimeFormatUnit, options?: Intl.RelativeTimeFormatOptions) =>
        new Intl.RelativeTimeFormat(locale, { numeric: 'auto', ...options }).format(value, unit),
      list: (items: string[], options?: Intl.ListFormatOptions) => new Intl.ListFormat(locale, options).format(items),
    }),
    [locale],
  )
}
