import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import {
  useGroup,
  useMe,
  usePolicies,
  useSetContribution,
  useSetTeamRoles,
  useSuggestedRoles,
  useTeamSession,
  useUpdateTeamSession,
} from '../../api/queries'
import type { RoleAssignment, TeamSessionDetail } from '../../api/types'
import { Select } from '../../components/Field'
import { Markdown } from '../../components/Markdown'
import { MarkdownEditor } from '../../components/MarkdownEditor'
import { ErrorMessage, Loading } from '../../components/Status'
import { useT } from '../../i18n'
import { useDates } from '../../lib/format'
import { useLabels } from '../../lib/labels'
import { useTopicTitles } from '../../lib/useTopicTitles'

export function TeamSessionPage() {
  const t = useT()
  const { dateTime: formatDateTime } = useDates()
  const { sessionId = '' } = useParams()
  const { data, error, isPending } = useTeamSession(sessionId)
  useDocumentTitle(data?.session.title)
  const { data: me } = useMe()
  const { data: group } = useGroup(data?.session.groupId)
  const topicTitle = useTopicTitles()

  if (isPending) return <Loading />
  if (error) return <ErrorMessage error={error} />
  const { session, roles } = data
  const isMentor = group?.myRole === 'mentor'
  const isCreator = session.createdBy === me?.id
  const holdsRole = roles.some((r) => r.userId === me?.id)
  const canEdit = isCreator || isMentor || holdsRole

  return (
    <div className="prose">
      <p className="muted small">
        <Link to="/time">{t('team.title')}</Link> / {t('team.session.breadcrumb')}
      </p>
      <h1>{session.title}</h1>
      <p className="muted small">
        {formatDateTime(session.scheduledFor ?? session.createdAt)}
        {session.topicId && (
          <>
            {' '}
            · <Link to={`/topicos/${session.topicId}`}>{topicTitle(session.topicId)}</Link>
          </>
        )}
      </p>
      {session.agenda && !canEdit && (
        <section aria-labelledby="agenda-title">
          <h2 id="agenda-title">{t('team.session.agenda')}</h2>
          <Markdown text={session.agenda} />
        </section>
      )}
      <Roles detail={data} myId={me?.id} canAssign={isCreator || isMentor} />
      {canEdit && <SessionRecord detail={data} />}
      {!canEdit && (session.findings || session.nextSteps) && (
        <section>
          <h2>{t('team.session.findings')}</h2>
          <Markdown text={session.findings} />
          <h2>{t('team.session.nextSteps')}</h2>
          <Markdown text={session.nextSteps} />
        </section>
      )}
    </div>
  )
}

function Roles({ detail, myId, canAssign }: { detail: TeamSessionDetail; myId?: string; canAssign: boolean }) {
  const t = useT()
  const L = useLabels()
  const { data: policies } = usePolicies()
  const { data: suggested = [] } = useSuggestedRoles(canAssign ? detail.session.groupId : undefined)
  const { data: group } = useGroup(detail.session.groupId)
  const setRoles = useSetTeamRoles()
  const nameOf = (id: string) => group?.members.find((m) => m.userId === id)?.displayName ?? id

  return (
    <section className="panel stack" aria-labelledby="roles-title">
      <h2 id="roles-title">{t('team.session.roles.title')}</h2>
      {policies && (
        <p className="hint">{t('team.session.roles.hint')}</p>
      )}
      {detail.roles.length === 0 ? (
        <p className="muted team-flush">{t('team.session.roles.empty')}</p>
      ) : (
        <ul className="list-plain">
          {detail.roles.map((r) => (
            <li key={`${r.userId}-${r.role}`}>
              <div className="row">
                <strong>{L.sessionRole[r.role]}</strong>
                <span>{r.displayName}</span>
              </div>
              {policies && (
                <p className="hint">{policies.sessionRoles.find((p) => p.id === r.role)?.description}</p>
              )}
              {r.userId === myId ? (
                <ContributionForm sessionId={detail.session.id} assignment={r} />
              ) : (
                r.contribution && <Markdown text={r.contribution} />
              )}
            </li>
          ))}
        </ul>
      )}
      {canAssign && group && <ManualRoles detail={detail} members={group.members} />}
      {canAssign && suggested.length > 0 && (
        <div className="stack">
          <p className="small team-flush">
            {t('team.session.roles.suggested', {
              list: suggested
                .map((s) =>
                  t('team.session.roles.suggestedItem', { role: L.sessionRole[s.role as RoleAssignment['role']], name: nameOf(s.userId) }),
                )
                .join(' · '),
            })}
          </p>
          <button
            type="button"
            className="button-secondary"
            onClick={() => setRoles.mutate({ id: detail.session.id, body: suggested })}
            disabled={setRoles.isPending}
          >
            {t('team.session.roles.useSuggested')}
          </button>
        </div>
      )}
      <ErrorMessage error={setRoles.error} />
    </section>
  )
}

const ROLE_IDS: RoleAssignment['role'][] = ['author', 'challenger', 'reviewer', 'synthesizer']

/** Distribuição manual: uma pessoa por papel (papéis vazios ficam sem ninguém). */
function ManualRoles({ detail, members }: { detail: TeamSessionDetail; members: { userId: string; displayName: string }[] }) {
  const t = useT()
  const L = useLabels()
  const setRoles = useSetTeamRoles()
  const initial = Object.fromEntries(ROLE_IDS.map((r) => [r, detail.roles.find((a) => a.role === r)?.userId ?? '']))
  const [choice, setChoice] = useState<Record<string, string>>(initial)

  function submit(e: FormEvent) {
    e.preventDefault()
    setRoles.mutate({
      id: detail.session.id,
      body: ROLE_IDS.filter((r) => choice[r]).map((r) => ({ userId: choice[r]!, role: r })),
    })
  }

  return (
    <details>
      <summary>{t('team.session.roles.manual')}</summary>
      <form onSubmit={submit} className="stack details-body" aria-label={t('team.session.roles.manualForm')}>
        <div className="filters filters-plain">
          {ROLE_IDS.map((r) => (
            <Select key={r} label={L.sessionRole[r]} value={choice[r]} onChange={(e) => setChoice({ ...choice, [r]: e.target.value })}>
              <option value="">{t('team.session.roles.nobody')}</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </Select>
          ))}
        </div>
        <ErrorMessage error={setRoles.error} />
        <button type="submit" className="button-secondary" disabled={setRoles.isPending}>
          {t('team.session.roles.save')}
        </button>
      </form>
    </details>
  )
}

function ContributionForm({ sessionId, assignment }: { sessionId: string; assignment: RoleAssignment }) {
  const t = useT()
  const L = useLabels()
  const save = useSetContribution()
  const [text, setText] = useState(assignment.contribution)
  function submit(e: FormEvent) {
    e.preventDefault()
    save.mutate({ id: sessionId, body: { role: assignment.role, contribution: text } })
  }
  return (
    <form onSubmit={submit} className="stack team-contribution-form">
      <MarkdownEditor
        label={t('team.session.contribution.label', { role: L.sessionRole[assignment.role] })}
        rows={4}
        value={text}
        onChange={setText}
      />
      <ErrorMessage error={save.error} />
      <button type="submit" className="button-quiet" disabled={save.isPending}>
        {t('team.session.contribution.save')}
      </button>
      {save.isSuccess && <p className="success small">{t('team.session.contribution.saved')}</p>}
    </form>
  )
}

function SessionRecord({ detail }: { detail: TeamSessionDetail }) {
  const t = useT()
  const update = useUpdateTeamSession()
  const [form, setForm] = useState({
    agenda: detail.session.agenda,
    findings: detail.session.findings,
    nextSteps: detail.session.nextSteps,
  })
  function submit(e: FormEvent) {
    e.preventDefault()
    update.mutate({ id: detail.session.id, body: form })
  }
  return (
    <form onSubmit={submit} className="panel stack team-record-form" aria-labelledby="record-title">
      <h2 id="record-title">{t('team.session.record.title')}</h2>
      <MarkdownEditor label={t('team.session.agenda')} placeholder={t('team.session.record.agendaPlaceholder')} rows={3} value={form.agenda} onChange={(agenda) => setForm({ ...form, agenda })} />
      <MarkdownEditor
        label={t('team.session.findings')}
        placeholder={t('team.session.record.findingsPlaceholder')}
        rows={6}
        hint={t('team.session.record.findingsHint')}
        value={form.findings}
        onChange={(findings) => setForm({ ...form, findings })}
      />
      <MarkdownEditor label={t('team.session.nextSteps')} placeholder={t('team.session.record.nextStepsPlaceholder')} rows={3} value={form.nextSteps} onChange={(nextSteps) => setForm({ ...form, nextSteps })} />
      <ErrorMessage error={update.error} />
      <button type="submit" disabled={update.isPending}>
        {t('team.session.record.save')}
      </button>
      {update.isSuccess && <p className="success small">{t('team.session.record.saved')}</p>}
    </form>
  )
}
