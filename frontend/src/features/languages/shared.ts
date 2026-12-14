import type { LanguageId, ProgressStatus, TopicProgress } from '../../api/types'

/** Ordem fixa das colunas, a mesma da API. */
export const LANGUAGE_IDS: LanguageId[] = ['c', 'java', 'javascript', 'typescript', 'python']

/** Comparação padrão: C (memória explícita) contra Python (tudo é referência). */
export const DEFAULT_PAIR: [LanguageId, LanguageId] = ['c', 'python']

export function isLanguageId(value: unknown): value is LanguageId {
  return LANGUAGE_IDS.includes(value as LanguageId)
}

/** Com quem comparar por padrão uma linguagem: C com Python; as demais com C. */
export function partnerOf(lang: LanguageId): LanguageId {
  return lang === 'c' ? 'python' : 'c'
}

/** Link para a página do conceito já comparando `lang` com o par padrão dela. */
export function compareHref(conceptId: string, lang?: LanguageId) {
  const base = `/linguagens/conceitos/${conceptId}`
  return lang ? `${base}?comparar=${lang},${partnerOf(lang)}` : base
}

/** Lê ?comparar=a,b; valores inválidos ou repetidos voltam ao par padrão. */
export function parsePair(value: string | null): [LanguageId, LanguageId] {
  const [a, b] = (value ?? '').split(',')
  return isLanguageId(a) && isLanguageId(b) && a !== b ? [a, b] : DEFAULT_PAIR
}

const ORDER: ProgressStatus[] = ['not_started', 'exploring', 'practicing', 'evidence', 'demonstrated']

/** Tópico ligado mais avançado (empate: o primeiro da lista do conceito). */
export function mostAdvanced(topics: string[], progress: Record<string, TopicProgress> | undefined) {
  let best: { topicId: string; status: ProgressStatus } | undefined
  for (const topicId of topics) {
    const status = progress?.[topicId]?.status ?? 'not_started'
    if (!best || ORDER.indexOf(status) > ORDER.indexOf(best.status)) best = { topicId, status }
  }
  return best
}
