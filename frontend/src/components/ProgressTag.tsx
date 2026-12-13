import type { ProgressStatus } from '../api/types'
import { PROGRESS_TONE } from '../lib/format'
import { useLabels } from '../lib/labels'

/** Preenchimento do círculo por estado: vazio → ¼ → ½ → ¾ → cheio (com check). */
const FILL: Record<Exclude<ProgressStatus, 'not_started' | 'demonstrated'>, string> = {
  exploring: 'M8 8V2a6 6 0 0 1 6 6z',
  practicing: 'M8 2a6 6 0 0 1 0 12z',
  evidence: 'M8 8V2a6 6 0 1 1-6 6z',
}

/** Ícone progressivo: a forma dá a ordem do ciclo sem depender da cor. Decorativo, o texto acompanha. */
export function StatusIcon({ status }: { status: ProgressStatus }) {
  return (
    <svg className="status-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      {status === 'demonstrated' ? (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path className="status-check" d="M4.8 8.2l2.1 2.1 4.3-4.6" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
          {status !== 'not_started' && <path d={FILL[status]} fill="currentColor" />}
        </>
      )}
    </svg>
  )
}

export function ProgressTag({ status }: { status: ProgressStatus }) {
  const labels = useLabels()
  return (
    <span className={`tag ${PROGRESS_TONE[status]}`}>
      <StatusIcon status={status} />
      {labels.progress[status]}
    </span>
  )
}
