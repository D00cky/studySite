import { useContext, useMemo } from 'react'
import type { ProgressStatus } from '../api/types'
import { I18nContext } from '../i18n/context'
import { DEFAULT_LOCALE, type Locale } from '../i18n/locales'
import { translate } from '../i18n/translate'
import { labelsFor } from './labels'

// Data sem hora (AAAA-MM-DD) vira meio-dia local, para não cair no dia anterior em fusos negativos.
const toDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)

const dateTimeFormats = new Map<Locale, Intl.DateTimeFormat>()
const dateFormats = new Map<Locale, Intl.DateTimeFormat>()

function cached(map: Map<Locale, Intl.DateTimeFormat>, locale: Locale, options: Intl.DateTimeFormatOptions) {
  let format = map.get(locale)
  if (!format) map.set(locale, (format = new Intl.DateTimeFormat(locale, options)))
  return format
}

export const formatDateTimeIn = (locale: Locale, iso?: string) =>
  iso ? cached(dateTimeFormats, locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso)) : ''
export const formatDateIn = (locale: Locale, iso?: string) =>
  iso ? cached(dateFormats, locale, { dateStyle: 'medium' }).format(toDate(iso)) : ''

/** 250 → "4h10" (pt-BR) / "4h 10m" (en); 50 → "50 min". */
export function formatMinutesIn(locale: Locale, total: number) {
  if (total < 60) return translate(locale, 'common.duration.minutes', { minutes: String(total) })
  const hours = String(Math.floor(total / 60))
  const m = total % 60
  return m === 0
    ? translate(locale, 'common.duration.hours', { hours })
    : translate(locale, 'common.duration.hoursMinutes', { hours, minutes: String(m).padStart(2, '0') })
}

/**
 * Datas e durações no idioma da interface:
 * `const fmt = useDates(); fmt.date(iso); fmt.dateTime(iso); fmt.minutes(250)`.
 */
export function useDates() {
  const { locale } = useContext(I18nContext)
  return useMemo(
    () => ({
      date: (iso?: string) => formatDateIn(locale, iso),
      dateTime: (iso?: string) => formatDateTimeIn(locale, iso),
      minutes: (total: number) => formatMinutesIn(locale, total),
    }),
    [locale],
  )
}

// Versões fixas em pt-BR, para código ainda não migrado; em componentes use useDates().
/** @deprecated use useDates().dateTime */
export const formatDateTime = (iso?: string) => formatDateTimeIn(DEFAULT_LOCALE, iso)
/** @deprecated use useDates().date */
export const formatDate = (iso?: string) => formatDateIn(DEFAULT_LOCALE, iso)
/** @deprecated use useDates().minutes */
export const formatMinutes = (total: number) => formatMinutesIn(DEFAULT_LOCALE, total)
/** @deprecated use useLabels().progress */
export const PROGRESS_LABEL = labelsFor(DEFAULT_LOCALE).progress

/** Classe da tag de cada estado (cores --status-<id>-* em components.css); uma por estado. */
export const PROGRESS_TONE: Record<ProgressStatus, string> = {
  not_started: 'status-not-started',
  exploring: 'status-exploring',
  practicing: 'status-practicing',
  evidence: 'status-evidence',
  demonstrated: 'status-demonstrated',
}

/** @deprecated só pt-BR; use t('ns.chave', { count }) com chaves _one/_other. */
export function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}
