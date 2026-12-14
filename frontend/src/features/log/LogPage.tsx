import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  useAttempts,
  useCreateNote,
  useMe,
  useMyAssessments,
  useMyEvidence,
  useMyNotes,
  useMyResourceEvents,
  useResources,
  usePolicies,
  useSessions,
  useUpdateNote,
  useUpdateProfile,
} from '../../api/queries'
import type { Note } from '../../api/types'
import { Select, TextField } from '../../components/Field'
import { InlineMarkdown, Markdown } from '../../components/Markdown'
import { MarkdownEditor } from '../../components/MarkdownEditor'
import { AttemptStatusTag, VisibilityTag } from '../../components/RecordTags'
import { EmptyState, ErrorMessage } from '../../components/Status'
import { useT } from '../../i18n'
import { useDates } from '../../lib/format'
import { usePolicyText } from '../../lib/policyText'
import { useTopicTitles } from '../../lib/useTopicTitles'

export function LogPage() {
  const t = useT()
  return (
    <>
      <h1>{t('log.title')}</h1>
      <p className="prose muted">{t('log.intro')}</p>
      <div className="two-col">
        <div className="stack">
          <Sessions />
          <Attempts />
          <EvidenceList />
          <Assessments />
          <ResourceEvents />
        </div>
        <aside className="stack" aria-label={t('log.asideLabel')}>
          <Notes />
          <WeeklyMode />
        </aside>
      </div>
    </>
  )
}

function Section({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return (
    <section className="panel" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  )
}

function Empty({ children }: { children: string }) {
  const t = useT()
  return <EmptyState title={children} action={{ to: '/roadmap', label: t('log.emptyAction') }} />
}

function Sessions() {
  const t = useT()
  const formatDateTime = useDates().dateTime
  const { data = [] } = useSessions()
  const topicTitle = useTopicTitles()
  return (
    <Section title={t('log.sessions.title')} id="log-sessions">
      {data.length === 0 ? (
        <Empty>{t('log.sessions.empty')}</Empty>
      ) : (
        <ul className="list-plain">
          {data.map((s) => (
            <li key={s.id}>
              <div className="row small">
                <strong>{formatDateTime(s.startedAt)}</strong>
                <span className="tag">{t(`log.mode.${s.mode}`)}</span>
                {s.topicId && <Link to={`/topicos/${s.topicId}`}>{topicTitle(s.topicId)}</Link>}
                {!s.endedAt && <span className="tag tag-accent">{t('log.sessions.running')}</span>}
              </div>
              {s.summary && (
                <div className="log-detail">
                  <Markdown text={s.summary} />
                </div>
              )}
              {s.restartNote && (
                <p className="small log-detail">
                  <span className="muted">{t('log.sessions.restartNote')}</span> <InlineMarkdown text={s.restartNote} />
                </p>
              )}
              {s.nextAction && (
                <p className="small log-detail">
                  <span className="muted">{t('log.sessions.nextAction')}</span> <InlineMarkdown text={s.nextAction} />
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

function Attempts() {
  const t = useT()
  const formatDateTime = useDates().dateTime
  const { data = [] } = useAttempts()
  const topicTitle = useTopicTitles()
  return (
    <Section title={t('log.attempts.title')} id="log-attempts">
      {data.length === 0 ? (
        <Empty>{t('log.attempts.empty')}</Empty>
      ) : (
        <ul className="list-plain">
          {data.map((a) => (
            <li key={a.id}>
              <div className="row small">
                <Link to={`/topicos/${a.topicId}`}>{topicTitle(a.topicId)}</Link>
                <AttemptStatusTag status={a.status} />
                <span className="muted">{formatDateTime(a.updatedAt)}</span>
              </div>
              {a.prediction && (
                <p className="small log-detail">
                  {t.rich('log.attempts.prediction', { text: <InlineMarkdown text={a.prediction} /> })}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

function EvidenceList() {
  const t = useT()
  const formatDateTime = useDates().dateTime
  const { data = [] } = useMyEvidence()
  const topicTitle = useTopicTitles()
  return (
    <Section title={t('log.evidence.title')} id="log-evidence">
      {data.length === 0 ? (
        <Empty>{t('log.evidence.empty')}</Empty>
      ) : (
        <ul className="list-plain">
          {data.map((e) => (
            <li key={e.id}>
              <div className="row">
                <strong>{e.title}</strong>
                <VisibilityTag visibility={e.visibility} />
              </div>
              <div className="muted small">
                {e.topicId && <Link to={`/topicos/${e.topicId}`}>{topicTitle(e.topicId)}</Link>}
                {e.projectId && <> · {t('log.evidence.project', { id: e.projectId })}</>} · {formatDateTime(e.updatedAt)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

function Assessments() {
  const t = useT()
  const formatDateTime = useDates().dateTime
  const { data = [] } = useMyAssessments()
  const { data: policies } = usePolicies()
  const topicTitle = useTopicTitles()
  const vocab = usePolicyText()
  const levelTitle = (level: number) => {
    const found = policies?.selfAssessmentLevels.find((l) => l.level === level)
    return found && vocab.level(found)
  }
  return (
    <Section title={t('log.assessments.title')} id="log-assessments">
      {data.length === 0 ? (
        <Empty>{t('log.assessments.empty')}</Empty>
      ) : (
        <ul className="list-plain">
          {data.map((a) => (
            <li key={a.id} className="small">
              <span lang={topicTitle.lang(a.topicId)}>{topicTitle(a.topicId)}</span>: {a.level} —{' '}
              <span lang={levelTitle(a.level)?.lang}>{levelTitle(a.level)?.value.title}</span>
              <span className="muted"> · {formatDateTime(a.createdAt)}</span>
              {a.note && <div>{a.note}</div>}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

function ResourceEvents() {
  const t = useT()
  const formatDateTime = useDates().dateTime
  const { data = [] } = useMyResourceEvents()
  const { data: resources = [] } = useResources({})
  const topicTitle = useTopicTitles()
  const resourceTitle = (id: string) => resources.find((r) => r.id === id)?.title ?? id
  return (
    <Section title={t('log.resources.title')} id="log-resources">
      <p className="hint">{t('log.resources.hint')}</p>
      {data.length === 0 ? (
        <Empty>{t('log.resources.empty')}</Empty>
      ) : (
        <ul className="list-plain">
          {data.map((r) => (
            <li key={r.id} className="small">
              {t.rich(r.kind === 'opened' ? 'log.resources.opened' : 'log.resources.read', {
                title: <strong>{resourceTitle(r.resourceId)}</strong>,
              })}
              {r.topicId && <> {t('log.resources.inTopic', { topic: topicTitle(r.topicId) })}</>}
              <span className="muted"> · {formatDateTime(r.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

function Notes() {
  const t = useT()
  const { data: notes = [] } = useMyNotes()
  const { data: me } = useMe()
  const create = useCreateNote()
  const update = useUpdateNote()
  const group = me?.groups[0]
  const [form, setForm] = useState({ title: '', body: '' })

  function submit(e: FormEvent) {
    e.preventDefault()
    create.mutate({ title: form.title, ...(form.body ? { body: form.body } : {}), visibility: 'private' }, { onSuccess: () => setForm({ title: '', body: '' }) })
  }

  const toggle = (n: Note) =>
    update.mutate(n.visibility === 'group' ? { id: n.id, visibility: 'private' } : { id: n.id, visibility: 'group', groupId: group!.id })

  return (
    <section className="panel stack" aria-labelledby="log-notes">
      <h2 id="log-notes">{t('log.notes.title')}</h2>
      {notes.length > 0 && (
        <ul className="list-plain">
          {notes.map((n) => (
            <li key={n.id}>
              <div className="row">
                <strong>{n.title}</strong>
                <VisibilityTag visibility={n.visibility} />
              </div>
              {n.body && (
                <div className="small">
                  <Markdown text={n.body} />
                </div>
              )}
              {group && (
                <button type="button" className="button-quiet" onClick={() => toggle(n)}>
                  {n.visibility === 'group' ? t('log.notes.makePrivate') : t('log.notes.share', { group: group.name })}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="stack">
        <TextField label={t('log.notes.titleLabel')} required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <MarkdownEditor label={t('log.notes.bodyLabel')} placeholder={t('log.notes.bodyPlaceholder')} rows={5} value={form.body} onChange={(body) => setForm({ ...form, body })} />
        <ErrorMessage error={create.error ?? update.error} />
        <button type="submit" className="button-secondary" disabled={create.isPending}>
          {t('log.notes.save')}
        </button>
        <p className="hint">{t('log.notes.hint')}</p>
      </form>
    </section>
  )
}

function WeeklyMode() {
  const t = useT()
  const { data: me } = useMe()
  const { data: policies } = usePolicies()
  const vocab = usePolicyText()
  const update = useUpdateProfile()
  const [mode, setMode] = useState<string | undefined>()
  if (!me || !policies) return null
  const selected = mode ?? me.weeklyMode
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault()
        update.mutate({ weeklyMode: selected })
      }}
      aria-labelledby="weekly-title"
    >
      <h2 id="weekly-title">{t('log.pace.title')}</h2>
      <Select label={t('log.pace.label')} value={selected} onChange={(e) => setMode(e.target.value)}>
        {policies.weeklyModes
          .filter((m) => m.id !== 'rescue')
          .map((policyMode) => {
            const { value: m, lang } = vocab.mode(policyMode)
            return (
              <option key={m.id} value={m.id} lang={lang}>
                {m.title} — {m.time}
              </option>
            )
          })}
      </Select>
      <p className="hint">{t('log.pace.hint')}</p>
      <ErrorMessage error={update.error} />
      <button type="submit" className="button-secondary" disabled={update.isPending}>
        {t('log.pace.save')}
      </button>
      {update.isSuccess && <p className="success small">{t('log.pace.saved')}</p>}
    </form>
  )
}
