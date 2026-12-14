import { ApiError } from '../api/client'
import type { TFunction } from '../i18n'
import { DEFAULT_LOCALE, type Locale } from '../i18n/locales'

const KNOWN_STATUS = new Set([400, 401, 403, 404, 409, 429])

/** Mensagem do catálogo para o status (conhecido ou 5xx); undefined se não houver. */
function statusText(status: number, t: TFunction): string | undefined {
  if (KNOWN_STATUS.has(status)) return t(`common.error.status.${status}`)
  if (status >= 500) return t('common.error.server')
  return undefined
}

/**
 * Texto de um erro no idioma da interface. O `detail` da API vem em pt-BR: em pt-BR ele é a
 * mensagem; nos outros idiomas vale uma mensagem própria por status conhecido (e 5xx) e o
 * `detail` fica só como último recurso. Sem `detail` (resposta sem Problem Details), o texto
 * sai do catálogo pelo status em qualquer idioma.
 */
export function errorText(error: unknown, locale: Locale, t: TFunction, overrides: Partial<Record<number, string>> = {}): string {
  if (error instanceof ApiError) {
    if (locale !== DEFAULT_LOCALE) {
      const own = overrides[error.status]
      if (own) return own
      const known = statusText(error.status, t)
      if (known) return known
    }
    return error.message || statusText(error.status, t) || t('common.error.generic')
  }
  if (error instanceof Error && error.message) return error.message
  return t('common.error.generic')
}
