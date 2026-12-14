import type { Translation } from '../api/types'

/**
 * Idioma de um campo do conteúdo: 'pt-BR' quando ele caiu no fallback (tradução `missing`,
 * ou caminho listado em `translation.fallback`), senão undefined (vale o lang da página).
 *
 * Caminhos como os do backend: "explanation", "kit[0].term", "languages.java". Um caminho
 * listado cobre os de dentro ("exercise" cobre "exercise.steps").
 */
export type ContentLangOf = (path?: string) => 'pt-BR' | undefined

export function contentLang(translation?: Translation): ContentLangOf {
  if (!translation || translation.lang === 'pt-BR') return () => undefined
  if (translation.status === 'missing') return () => 'pt-BR'
  const fallback = translation.fallback ?? []
  if (fallback.length === 0) return () => undefined
  return (path) =>
    path !== undefined && fallback.some((f) => path === f || path.startsWith(`${f}.`) || path.startsWith(`${f}[`))
      ? 'pt-BR'
      : undefined
}

/** Prefixa os caminhos de um item de lista: within('kit[0]')('term') = "kit[0].term". */
export function within(langOf: ContentLangOf, prefix: string): ContentLangOf {
  return (path) => langOf(path ? `${prefix}.${path}` : prefix)
}

/** Status que pedem aviso: rascunho de agente ou texto ainda no original. */
export type PendingStatus = 'draft' | 'missing'

const pendingOf = (t?: Translation): PendingStatus | null =>
  t && t.lang !== 'pt-BR' && (t.status === 'draft' || t.status === 'missing') ? t.status : null

export interface TranslationSummary {
  /** Status que cobre a maioria da lista: vira um aviso único no topo; null = sem aviso. */
  notice: PendingStatus | null
  /** O item ainda precisa do selo próprio (foge da maioria)? */
  badgeFor: (translation?: Translation) => boolean
}

/**
 * Agrupa os selos de tradução de uma lista. Quando a maioria estrita dos itens (e pelo menos
 * dois) tem o mesmo status pendente, a lista ganha um aviso no topo e só quem foge dele leva
 * selo; senão cada item pendente leva o seu. `suppress`: a página inteira já avisou (tópico
 * `missing`), então a lista não repete nada.
 */
export function summarizeTranslation(
  items: readonly { translation?: Translation }[],
  { suppress = false }: { suppress?: boolean } = {},
): TranslationSummary {
  if (suppress) return { notice: null, badgeFor: () => false }
  const counts: Record<PendingStatus, number> = { draft: 0, missing: 0 }
  for (const item of items) {
    const status = pendingOf(item.translation)
    if (status) counts[status]++
  }
  const top: PendingStatus = counts.missing >= counts.draft ? 'missing' : 'draft'
  const notice = counts[top] >= 2 && counts[top] * 2 > items.length ? top : null
  return {
    notice,
    badgeFor: (translation) => {
      const status = pendingOf(translation)
      return status !== null && status !== notice
    },
  }
}
