import type { ReviewStatus, Verdict } from '../../api/types'
import { REVIEW_STATUS_TONE, useLabels } from '../../lib/labels'

type Icon = 'waiting' | 'alert' | 'check' | 'closed' | 'comment'

/** Ícone das tags de revisão: a forma distingue o estado sem depender da cor. Decorativo, o texto acompanha. */
function ReviewIcon({ icon }: { icon: Icon }) {
  return (
    <svg className="review-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      {icon === 'waiting' && (
        <>
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M8 8V2a6 6 0 1 1-6 6z" fill="currentColor" />
        </>
      )}
      {icon === 'alert' && (
        <>
          <path d="M8 1.8l6.6 11.7H1.4z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M8 6.2v3.4M8 11.6v.1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}
      {icon === 'check' && (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path className="review-check" d="M4.8 8.2l2.1 2.1 4.3-4.6" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {icon === 'closed' && <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />}
      {icon === 'comment' && (
        <path d="M2.5 3h11v7.5h-6L4.5 13v-2.5h-2z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      )}
    </svg>
  )
}

const STATUS_ICON: Record<ReviewStatus, Icon> = { open: 'waiting', changes_requested: 'alert', accepted: 'check', closed: 'closed' }
const VERDICT_ICON: Record<Verdict, Icon> = { comment: 'comment', changes_requested: 'alert', accepted: 'check' }
const VERDICT_TONE: Record<Verdict, string> = { comment: '', changes_requested: 'tag-warning', accepted: 'tag-success' }

/**
 * Status de um pedido de revisão. `perspective="requester"` usa o rótulo de quem pediu
 * ("Aguardando revisão"); o padrão é o da revisão ("Aberta").
 */
export function ReviewStatusTag({ status, perspective = 'review' }: { status: ReviewStatus; perspective?: 'review' | 'requester' }) {
  const L = useLabels()
  const label = perspective === 'requester' ? L.requestStatus[status] : L.reviewStatus[status]
  return (
    <span className={`tag ${REVIEW_STATUS_TONE[status]}`}>
      <ReviewIcon icon={STATUS_ICON[status]} />
      {label}
    </span>
  )
}

/** Veredito de um feedback ("Pediu mudanças", "Aprovou", "Comentário"). */
export function VerdictTag({ verdict }: { verdict: Verdict }) {
  const L = useLabels()
  return (
    <span className={`tag ${VERDICT_TONE[verdict]}`}>
      <ReviewIcon icon={VERDICT_ICON[verdict]} />
      {L.verdict[verdict]}
    </span>
  )
}
