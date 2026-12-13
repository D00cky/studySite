import type { Attempt, Visibility } from '../api/types'
import { useLabels } from '../lib/labels'

type Icon = 'progress' | 'done' | 'stopped' | 'shared' | 'private'

/** Ícone das tags de registro: a forma distingue o estado sem depender da cor. Decorativo, o texto acompanha. */
function RecordIcon({ icon }: { icon: Icon }) {
  return (
    <svg className="record-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      {icon === 'progress' && (
        <>
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" />
        </>
      )}
      {/* Check vazado: concluir a tentativa não é o mesmo que "Demonstrado" (círculo cheio). */}
      {icon === 'done' && (
        <>
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M5.2 8.2l1.9 1.9 3.8-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {icon === 'stopped' && (
        <>
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M5.5 8h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}
      {icon === 'shared' && (
        <>
          <circle cx="5.6" cy="5.4" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="11" cy="6.2" r="1.8" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M1.8 13.2c.4-2.4 2-3.7 3.8-3.7s3.4 1.3 3.8 3.7M9.6 10.1c.5-.4 1-.6 1.6-.6 1.5 0 2.7 1.1 3 3.1" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {icon === 'private' && (
        <>
          <rect x="3.2" y="7" width="9.6" height="6.8" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M5.4 7V5.2a2.6 2.6 0 0 1 5.2 0V7" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </>
      )}
    </svg>
  )
}

const ATTEMPT: Record<Attempt['status'], { icon: Icon; tone: string }> = {
  in_progress: { icon: 'progress', tone: 'tag-accent' },
  submitted: { icon: 'done', tone: 'tag-success' },
  abandoned: { icon: 'stopped', tone: '' },
}

const VISIBILITY: Record<Visibility, { icon: Icon; tone: string }> = {
  group: { icon: 'shared', tone: 'tag-accent' },
  private: { icon: 'private', tone: '' },
}

/** Status de uma tentativa de exercício ("Em andamento", "Concluída", "Abandonada"). */
export function AttemptStatusTag({ status }: { status: Attempt['status'] }) {
  const { icon, tone } = ATTEMPT[status]
  const label = useLabels().attempt[status]
  return (
    <span className={`tag ${tone}`.trim()}>
      <RecordIcon icon={icon} />
      {label}
    </span>
  )
}

/** Quem vê o registro: "Compartilhada" (grupo) ou "Privada" (só a pessoa). */
export function VisibilityTag({ visibility }: { visibility: Visibility }) {
  const { icon, tone } = VISIBILITY[visibility]
  const label = useLabels().visibility[visibility]
  return (
    <span className={`tag ${tone}`.trim()}>
      <RecordIcon icon={icon} />
      {label}
    </span>
  )
}
