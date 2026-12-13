import { useEffect, useRef, useState, type FormEvent, type Ref } from 'react'
import { Link } from 'react-router'
import { useCreateEvidence, useMe, useMyReviews, useRequestReview } from '../../api/queries'
import type { Attempt, Evidence, ReviewRequest, Topic, TopicWorkspace } from '../../api/types'
import { Select, TextArea, TextField } from '../../components/Field'
import { MarkdownEditor } from '../../components/MarkdownEditor'
import { EmptyState, ErrorMessage } from '../../components/Status'
import { useT } from '../../i18n'
import { useDates } from '../../lib/format'
import { REVIEW_STATUS_TONE, useLabels } from '../../lib/labels'

const KINDS: Evidence['kind'][] = ['text', 'repository', 'artifact']

/** Tentativa a que a evidência se liga: a ativa ou, sem ela, a concluída mais recente. */
function attemptForEvidence(attempts: Attempt[]) {
  const active = attempts.find((a) => a.status === 'in_progress')
  if (active) return active
  return attempts
    .filter((a) => a.status === 'submitted')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
}

interface EvidencePanelProps {
  topic: Topic
  workspace: TopicWorkspace
  /** Campo "Título" do formulário, para a página levar o foco até ele. */
  titleRef?: Ref<HTMLInputElement>
  /** O passo atual do ciclo é a evidência: o painel tem o botão primário da coluna. */
  primary?: boolean
}

type RequestReview = ReturnType<typeof useRequestReview>
type RequestSummary = Pick<ReviewRequest, 'id' | 'status'>

export function EvidencePanel({ topic, workspace, titleRef, primary = false }: EvidencePanelProps) {
  const attempt = attemptForEvidence(workspace.attempts)
  const reviews = useMyReviews()
  const t = useT()
  // A mutação mora aqui, no painel que não desmonta: depois do POST o refetch troca o
  // formulário pela tag, e o retorno do mutate precisa continuar chegando.
  const request = useRequestReview()
  const [justRequested, setJustRequested] = useState<{ evidenceId: string; id: string }>()
  // Um pedido de revisão aberto por vez; enquanto ele está aberto, "Enviar pedido" é o primário.
  const [requestingId, setRequestingId] = useState<string | null>(null)

  // O backend devolve os pedidos do mais recente para o mais antigo; vale o último de cada evidência.
  const requestFor = (evidenceId: string): RequestSummary | undefined =>
    reviews.data?.requested.find((r) => r.evidenceId === evidenceId && r.status !== 'closed') ??
    (justRequested?.evidenceId === evidenceId ? { id: justRequested.id, status: 'open' } : undefined)

  function submitRequest(evidenceId: string, body: { groupId: string; question?: string }) {
    request.mutate(
      { evidenceId, ...body },
      {
        onSuccess: (thread) => {
          setJustRequested({ evidenceId, id: thread.request.id })
          setRequestingId(null)
        },
      },
    )
  }

  return (
    <section className="panel stack" aria-labelledby="evidence-panel-title">
      <h2 id="evidence-panel-title">{t('topic.evidence.title')}</h2>
      {workspace.evidence.length > 0 ? (
        <ul className="list-plain">
          {workspace.evidence.map((e) => (
            <EvidenceItem
              key={e.id}
              evidence={e}
              // Enquanto os pedidos carregam, não dá para saber se já existe um: nada de "Pedir revisão".
              requestsLoading={reviews.isPending}
              request={requestFor(e.id)}
              focusRequestLink={justRequested?.evidenceId === e.id}
              mutation={request}
              requesting={requestingId === e.id}
              onRequesting={(on) => setRequestingId(on ? e.id : null)}
              primary={primary}
              onRequest={(body) => submitRequest(e.id, body)}
            />
          ))}
        </ul>
      ) : (
        <EmptyState title={t('topic.evidence.emptyTitle')}>{t('topic.evidence.emptyBody')}</EmptyState>
      )}
      <p role="status" className="small success flush">
        {justRequested ? t('topic.evidence.requested') : ''}
      </p>
      <EvidenceForm topic={topic} attempt={attempt} titleRef={titleRef} primary={primary && requestingId === null} />
    </section>
  )
}

interface EvidenceItemProps {
  evidence: Evidence
  requestsLoading: boolean
  request?: RequestSummary
  focusRequestLink: boolean
  mutation: RequestReview
  requesting: boolean
  onRequesting: (on: boolean) => void
  primary: boolean
  onRequest: (body: { groupId: string; question?: string }) => void
}

function EvidenceItem(props: EvidenceItemProps) {
  const { evidence, requestsLoading, request, focusRequestLink, mutation, requesting, onRequesting, primary, onRequest } = props
  const requestLink = useRef<HTMLAnchorElement>(null)
  const t = useT()
  const L = useLabels()
  const hasRequest = !!request

  // Depois de pedir, o foco vai para o link do pedido, que substitui o formulário.
  useEffect(() => {
    if (focusRequestLink && hasRequest) requestLink.current?.focus()
  }, [focusRequestLink, hasRequest])

  return (
    <li>
      <strong>{evidence.title}</strong>{' '}
      <span className="tag">{L.visibility[evidence.visibility]}</span>
      {evidence.url && (
        <div className="small">
          <a href={evidence.url} target="_blank" rel="noopener noreferrer">
            {evidence.url}
          </a>
        </div>
      )}
      {request ? (
        <div className="row small evidence-request">
          <span className={`tag ${REVIEW_STATUS_TONE[request.status]}`}>{L.requestStatus[request.status]}</span>
          <Link ref={requestLink} to={`/revisoes/${request.id}`}>
            {t('topic.evidence.viewRequest')}
          </Link>
        </div>
      ) : requestsLoading ? null : requesting ? (
        <ReviewRequestForm mutation={mutation} primary={primary} onSubmit={onRequest} onCancel={() => onRequesting(false)} />
      ) : (
        <button type="button" className="button-quiet evidence-request" onClick={() => onRequesting(true)}>
          {t('topic.evidence.requestReview')}
        </button>
      )}
    </li>
  )
}

function ReviewRequestForm({
  mutation,
  primary,
  onSubmit,
  onCancel,
}: {
  mutation: RequestReview
  primary: boolean
  onSubmit: (body: { groupId: string; question?: string }) => void
  onCancel: () => void
}) {
  const { data: me } = useMe()
  const t = useT()
  const groups = me?.groups ?? []
  const [groupId, setGroupId] = useState(groups[0]?.id ?? '')
  const [question, setQuestion] = useState('')

  if (groups.length === 0) {
    return (
      <p className="small">
        {t.rich('topic.evidence.needGroup', { team: <Link to="/time">{t('topic.evidence.team')}</Link> })}
      </p>
    )
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    onSubmit({ groupId, ...(question ? { question } : {}) })
  }

  return (
    <form onSubmit={submit} className="stack evidence-request">
      {groups.length > 1 && (
        <Select label={t('topic.evidence.group')} value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
      )}
      <TextArea
        label={t('topic.evidence.question')}
        placeholder={t('topic.evidence.questionPlaceholder')}
        rows={2}
        hint={t('topic.evidence.questionHint')}
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
      />
      <ErrorMessage error={mutation.error} />
      <div className="row">
        <button type="submit" className={primary ? undefined : 'button-secondary'} disabled={mutation.isPending}>
          {t('topic.evidence.send')}
        </button>
        <button type="button" className="button-quiet" onClick={onCancel}>
          {t('topic.evidence.cancel')}
        </button>
      </div>
    </form>
  )
}

interface EvidenceFormProps {
  topic: Topic
  attempt?: Attempt
  titleRef?: Ref<HTMLInputElement>
  primary: boolean
}

function EvidenceForm({ topic, attempt, titleRef, primary }: EvidenceFormProps) {
  const attemptId = attempt?.id
  const { data: me } = useMe()
  const t = useT()
  const fmt = useDates()
  const create = useCreateEvidence()
  const empty = { title: '', kind: 'text' as Evidence['kind'], url: '', body: '', aiAssistance: '', share: false }
  const [form, setForm] = useState(empty)
  const group = me?.groups[0]

  // Voltar a editar tira o "Evidência salva" da tentativa anterior.
  function edit(patch: Partial<typeof empty>) {
    if (create.isSuccess) create.reset()
    setForm({ ...form, ...patch })
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    create.mutate(
      {
        topicId: topic.id,
        ...(attemptId ? { attemptId } : {}),
        kind: form.kind,
        title: form.title,
        ...(form.kind !== 'text' ? { url: form.url } : {}),
        ...(form.body ? { body: form.body } : {}),
        ...(form.aiAssistance ? { aiAssistance: form.aiAssistance } : {}),
        ...(form.share && group ? { visibility: 'group', groupId: group.id } : { visibility: 'private' }),
      },
      { onSuccess: () => setForm(empty) },
    )
  }

  return (
    <form onSubmit={submit} className="stack" aria-label={t('topic.evidence.form')}>
      <h3 className="evidence-form-title">{t('topic.evidence.form')}</h3>
      {attempt && (
        <p className="hint flush">
          {attempt.startedAt
            ? t('topic.evidence.linkedTo', { date: fmt.date(attempt.startedAt) })
            : t('topic.evidence.linkedToAttempt')}
        </p>
      )}
      <TextField ref={titleRef} label={t('topic.evidence.fieldTitle')} required maxLength={200} value={form.title} onChange={(e) => edit({ title: e.target.value })} />
      <Select label={t('topic.evidence.kind')} value={form.kind} onChange={(e) => edit({ kind: e.target.value as Evidence['kind'] })}>
        {KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {t(`topic.evidence.kinds.${kind}`)}
          </option>
        ))}
      </Select>
      {form.kind !== 'text' && (
        <TextField label={t('topic.evidence.link')} type="url" required value={form.url} onChange={(e) => edit({ url: e.target.value })} />
      )}
      <MarkdownEditor
        label={t('topic.evidence.body')}
        placeholder={t('topic.evidence.bodyPlaceholder')}
        rows={5}
        hint={t('topic.evidence.bodyHint')}
        value={form.body}
        onChange={(body) => edit({ body })}
      />
      <TextArea
        label={t('topic.evidence.ai')}
        placeholder={t('topic.evidence.aiPlaceholder')}
        rows={2}
        value={form.aiAssistance}
        onChange={(e) => edit({ aiAssistance: e.target.value })}
      />
      {group && (
        <label className="choice small">
          <input type="checkbox" checked={form.share} onChange={(e) => edit({ share: e.target.checked })} />
          <span>{t('topic.evidence.share', { group: group.name })}</span>
        </label>
      )}
      <ErrorMessage error={create.error} />
      <button type="submit" className={primary ? undefined : 'button-secondary'} disabled={create.isPending}>
        {t('topic.evidence.save')}
      </button>
      <p role="status" className="small success flush">
        {create.isSuccess ? t('topic.evidence.saved') : ''}
      </p>
    </form>
  )
}
