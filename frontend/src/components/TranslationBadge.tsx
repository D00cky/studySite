import type { Translation } from '../api/types'
import { useT } from '../i18n'
import type { PendingStatus } from '../lib/translation'

/** Ícone do selo: lápis = rascunho; balão cortado = sem tradução. Decorativo, o texto acompanha. */
function TranslationIcon({ status }: { status: PendingStatus }) {
  return (
    <svg className="record-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      {status === 'draft' ? (
        <path
          d="M3 13l.6-2.6 6.8-6.8a1.4 1.4 0 0 1 2 2l-6.8 6.8zM9.4 4.6l2 2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      ) : (
        <>
          <path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M2 14L14 2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}

/**
 * Selo honesto do idioma do conteúdo: "Rascunho não revisado" (tradução de agente, sem revisão
 * humana) ou "Tradução pendente" (o texto aparece no original pt-BR). Reviewed/source: nada.
 */
export function TranslationBadge({ translation }: { translation?: Translation }) {
  const t = useT()
  const status = translation?.status
  if (status !== 'draft' && status !== 'missing') return null
  return (
    // Neutro de propósito: tag-warning é a cor de "Com evidência", e isto não é progresso.
    <span className="tag translation-badge">
      <TranslationIcon status={status} />
      {t(`common.translation.${status}`)}
    </span>
  )
}

/**
 * Linha discreta abaixo do título de uma página (tópico, projeto): o selo sai da linha do h1
 * para não competir com o título nem com o estado de progresso.
 */
export function TranslationNote({ translation }: { translation?: Translation }) {
  const t = useT()
  const status = translation?.status
  if (status !== 'draft' && status !== 'missing') return null
  return (
    <p className="translation-note">
      <TranslationIcon status={status} />
      {t(`common.translation.page.${status}`)}
    </p>
  )
}

/**
 * Aviso único no topo de uma lista cujos itens estão, na maioria, no mesmo status (ver
 * summarizeTranslation). `messages` troca o texto padrão ("As descrições desta seção...") por
 * chaves próprias da página, uma por status (ex.: languages.notice).
 */
export function TranslationNotice({
  status,
  messages = 'common.translation.section',
}: {
  status: PendingStatus | null | undefined
  messages?: string
}) {
  const t = useT()
  if (!status) return null
  return (
    <p role="note" className="translation-note">
      <TranslationIcon status={status} />
      {t(`${messages}.${status}`)}
    </p>
  )
}
