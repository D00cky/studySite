import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import {
  useCreateGroup,
  useCreateTeamSession,
  useGroup,
  useGroupProgress,
  useGroupProjects,
  useGroupSessions,
  useGroupSuggestions,
  useJoinGroup,
  useMe,
  useMyReviews,
  useProjects,
  useReviewSuggestion,
  useStartGroupProject,
} from '../../api/queries'
import type { GroupDetail } from '../../api/types'
import { Select, TextArea, TextField } from '../../components/Field'
import { ProgressTag } from '../../components/ProgressTag'
import { EmptyState, ErrorMessage, Loading } from '../../components/Status'
import { useT } from '../../i18n'
import { useDates } from '../../lib/format'
import { useLabels } from '../../lib/labels'
import { useTopicTitles } from '../../lib/useTopicTitles'
import { ReviewStatusTag } from '../review/ReviewTag'
import { SignalsSection } from './SignalsSection'

export function TeamPage() {
  const t = useT()
  const { data: me } = useMe()
  const [params, setParams] = useSearchParams()
  const groups = me?.groups ?? []
  const groupId = params.get('grupo') ?? groups[0]?.id
  const { data: group, error, isPending } = useGroup(groupId)

  if (!me) return <Loading />
  if (groups.length === 0) return <NoGroup />

  return (
    <>
      <div className="row team-header">
        <h1>{t('team.titleWithGroup', { name: group?.name ?? '…' })}</h1>
        {groups.length > 1 && (
          <div className="team-group-select">
            <Select label={t('team.groupSelect')} value={groupId} onChange={(e) => setParams({ grupo: e.target.value })}>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>
      {isPending && <Loading />}
      <ErrorMessage error={error} />
      {group && (
        <div className="two-col">
          <div className="stack">
            <SignalsSummary group={group} />
            <ReviewQueue groupId={group.id} />
            <MyRequests groupId={group.id} />
            <SignalsSection group={group} />
            <TeamSessions groupId={group.id} />
            <GroupProjects groupId={group.id} />
            <SharedProgress groupId={group.id} />
          </div>
          <aside className="stack" aria-label={t('team.asideLabel')}>
            <Members group={group} />
            <Suggestions group={group} />
            <JoinOrCreate compact />
          </aside>
        </div>
      )}
    </>
  )
}

function SignalsSummary({ group }: { group: GroupDetail }) {
  const t = useT()
  const s = group.signals
  return (
    <section className="callout" aria-labelledby="signals-summary-title">
      <h2 id="signals-summary-title" className="visually-hidden">
        {t('team.signals.title')}
      </h2>
      <p className="team-flush">
        {t('team.signals.summary', {
          reviews: t('team.signals.openReviews', { count: s.openReviews }),
          blockers: t('team.signals.blockers', { count: s.openBlockers }),
          wantHelp: t('team.signals.wantHelp', { count: s.wantHelp }),
          canHelp: t('team.signals.canHelp', { count: s.canHelp }),
        })}
      </p>
    </section>
  )
}

function ReviewQueue({ groupId }: { groupId: string }) {
  const t = useT()
  const { data } = useMyReviews()
  const topicTitle = useTopicTitles()
  const toReview = data?.toReview.filter((r) => r.groupId === groupId) ?? []
  return (
    <section className="panel" aria-labelledby="queue-title">
      <h2 id="queue-title">{t('team.queue.title')}</h2>
      {toReview.length === 0 ? (
        <p className="muted team-flush">{t('team.queue.empty')}</p>
      ) : (
        <ul className="list-plain">
          {toReview.map((r) => (
            <li key={r.id}>
              <Link to={`/revisoes/${r.id}`}>{r.evidenceTitle}</Link>
              <div className="muted small">
                {r.requesterName}
                {r.topicId && <> · {topicTitle(r.topicId)}</>}
                {r.reviewerName && <> · {t('team.queue.claimedBy', { name: r.reviewerName })}</>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function MyRequests({ groupId }: { groupId: string }) {
  const t = useT()
  const { data, isPending, error } = useMyReviews()
  const topicTitle = useTopicTitles()
  const requested = data?.requested.filter((r) => r.groupId === groupId) ?? []
  return (
    <section className="panel" aria-labelledby="my-requests-title">
      <h2 id="my-requests-title">{t('team.requests.title')}</h2>
      {isPending ? (
        <Loading variant="lines" count={2} />
      ) : error ? (
        <ErrorMessage error={error} />
      ) : requested.length === 0 ? (
        <EmptyState title={t('team.requests.emptyTitle')} action={{ to: '/roadmap', label: t('team.requests.emptyAction') }}>
          {t('team.requests.emptyBody')}
        </EmptyState>
      ) : (
        <ul className="list-plain">
          {requested.map((r) => (
            <li key={r.id}>
              <Link to={`/revisoes/${r.id}`}>{r.evidenceTitle}</Link>{' '}
              <ReviewStatusTag status={r.status} perspective="requester" />
              <div className="muted small">
                {r.topicId && <>{topicTitle(r.topicId)} · </>}
                {r.reviewerName ? t('team.requests.with', { name: r.reviewerName }) : t('team.requests.unclaimed')}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function TeamSessions({ groupId }: { groupId: string }) {
  const t = useT()
  const { dateTime: formatDateTime } = useDates()
  const { data: sessions = [] } = useGroupSessions(groupId)
  const create = useCreateTeamSession(groupId)
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [agenda, setAgenda] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    create.mutate({ title, ...(agenda ? { agenda } : {}) }, { onSuccess: (d) => navigate(`/sessoes/${d.session.id}`) })
  }

  return (
    <section className="panel stack" aria-labelledby="sessions-title">
      <h2 id="sessions-title">{t('team.sessions.title')}</h2>
      {sessions.length === 0 && (
        <EmptyState title={t('team.sessions.emptyTitle')}>{t('team.sessions.emptyBody')}</EmptyState>
      )}
      {sessions.length > 0 && (
        <ul className="list-plain">
          {sessions.map((s) => (
            <li key={s.id}>
              <Link to={`/sessoes/${s.id}`}>{s.title}</Link>
              <span className="muted small"> · {formatDateTime(s.scheduledFor ?? s.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
      <details>
        <summary>{t('team.sessions.new')}</summary>
      <form onSubmit={submit} className="stack details-body">
        <TextField label={t('team.sessions.titleLabel')} required value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextArea label={t('team.sessions.agendaLabel')} placeholder={t('team.sessions.agendaPlaceholder')} rows={2} value={agenda} onChange={(e) => setAgenda(e.target.value)} />
        <ErrorMessage error={create.error} />
        <button type="submit" className="button-secondary" disabled={create.isPending}>
          {t('team.sessions.create')}
        </button>
      </form>
      </details>
    </section>
  )
}

function GroupProjects({ groupId }: { groupId: string }) {
  const t = useT()
  const { data: started = [] } = useGroupProjects(groupId)
  const { data: catalog = [] } = useProjects()
  const start = useStartGroupProject(groupId)
  const available = catalog.filter((p) => !started.some((s) => s.project.id === p.id))
  const [projectId, setProjectId] = useState('')

  return (
    <section className="panel stack" aria-labelledby="group-projects-title">
      <h2 id="group-projects-title">{t('team.projects.title')}</h2>
      {started.length > 0 && (
        <ul className="list-plain">
          {started.map((gp) => {
            const done = gp.milestones.filter((m) => m.status === 'done').length
            return (
              <li key={gp.groupProject.id}>
                <Link to={`/projetos-do-grupo/${gp.groupProject.id}`}>{gp.project.title}</Link>
                <span className="muted small">
                  {' '}
                  · {t('team.projects.milestones', { done, total: gp.project.milestones.length })} ·{' '}
                  {t('team.projects.contributions', { count: gp.contributions.length })}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {available.length > 0 && (
        <form
          className="row team-project-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (projectId) start.mutate({ projectId })
          }}
        >
          <div className="team-project-select">
            <Select label={t('team.projects.startLabel')} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">{t('team.projects.choose')}</option>
              {available.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </Select>
          </div>
          <button type="submit" className="button-secondary" disabled={!projectId || start.isPending}>
            {t('team.projects.start')}
          </button>
        </form>
      )}
      <ErrorMessage error={start.error} />
    </section>
  )
}

function SharedProgress({ groupId }: { groupId: string }) {
  const t = useT()
  const { data: members = [] } = useGroupProgress(groupId)
  const topicTitle = useTopicTitles()
  return (
    <section className="panel" aria-labelledby="shared-progress-title">
      <h2 id="shared-progress-title">{t('team.shared.title')}</h2>
      <p className="hint">{t('team.shared.hint')}</p>
      <ul className="list-plain">
        {members.map((m) => {
          const topics = Object.values(m.topics).filter((topic) => topic.status !== 'not_started')
          return (
            <li key={m.userId}>
              <h3 className="team-flush">{m.displayName}</h3>
              {topics.length === 0 ? (
                <p className="muted small team-flush">{t('team.shared.nothing')}</p>
              ) : (
                <ul className="small">
                  {topics.map((topic) => (
                    <li key={topic.topicId}>
                      {topicTitle(topic.topicId)} <ProgressTag status={topic.status} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Members({ group }: { group: GroupDetail }) {
  const t = useT()
  const L = useLabels()
  return (
    <section className="panel" aria-labelledby="members-title">
      <h2 id="members-title">{t('team.members.title')}</h2>
      <ul className="list-plain">
        {group.members.map((m) => (
          <li key={m.userId} className="row team-member">
            <span>{m.displayName}</span>
            <span className="muted small">{L.role[m.role]}</span>
          </li>
        ))}
      </ul>
      {group.inviteCode && (
        <p className="small team-invite">
          {t.rich('team.members.inviteCode', { code: <code>{group.inviteCode}</code> })}
        </p>
      )}
    </section>
  )
}

function Suggestions({ group }: { group: GroupDetail }) {
  const t = useT()
  const { data: suggestions = [] } = useGroupSuggestions(group.id)
  const review = useReviewSuggestion()
  const pending = suggestions.filter((s) => s.status === 'pending')
  if (pending.length === 0) return null
  return (
    <section className="panel" aria-labelledby="suggestions-title">
      <h2 id="suggestions-title">{t('team.suggestions.title')}</h2>
      <ul className="list-plain">
        {pending.map((s) => (
          <li key={s.id}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {s.title}
            </a>
            <div className="muted small">
              {s.suggestedByName}
              {s.rationale && <> — {s.rationale}</>}
            </div>
            {group.myRole === 'mentor' && (
              <div className="row team-suggestion-actions">
                <button type="button" className="button-quiet" onClick={() => review.mutate({ id: s.id, status: 'accepted' })}>
                  {t('team.suggestions.accept')}
                </button>
                <button type="button" className="button-quiet" onClick={() => review.mutate({ id: s.id, status: 'rejected' })}>
                  {t('team.suggestions.reject')}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {group.myRole === 'mentor' && (
        <p className="hint">{t('team.suggestions.hint')}</p>
      )}
      <ErrorMessage error={review.error} />
    </section>
  )
}

function NoGroup() {
  const t = useT()
  return (
    <div className="prose">
      <h1>{t('team.title')}</h1>
      <p>{t('team.noGroup.body')}</p>
      <JoinOrCreate />
    </div>
  )
}

function JoinOrCreate({ compact = false }: { compact?: boolean }) {
  const t = useT()
  const join = useJoinGroup()
  const create = useCreateGroup()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const content = (
    <div className="stack">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          join.mutate({ inviteCode: code }, { onSuccess: () => setCode('') })
        }}
      >
        <TextField label={t('team.join.codeLabel')} required value={code} onChange={(e) => setCode(e.target.value)} />
        <ErrorMessage error={join.error} />
        <button type="submit" disabled={join.isPending}>
          {t('team.join.submit')}
        </button>
      </form>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          create.mutate({ name }, { onSuccess: () => setName('') })
        }}
      >
        <TextField label={t('team.join.nameLabel')} required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        <ErrorMessage error={create.error} />
        <button type="submit" className="button-secondary" disabled={create.isPending}>
          {t('team.join.create')}
        </button>
      </form>
    </div>
  )
  return compact ? (
    <details>
      <summary>{t('team.join.other')}</summary>
      <div className="details-body">{content}</div>
    </details>
  ) : (
    content
  )
}
