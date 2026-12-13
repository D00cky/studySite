import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { useCreateEvidence, useGroupProject, useSetMilestone } from '../../api/queries'
import type { Evidence, GroupProjectDetail, MilestoneStatus } from '../../api/types'
import { Select, TextArea, TextField } from '../../components/Field'
import { MarkdownEditor } from '../../components/MarkdownEditor'
import { EmptyState, ErrorMessage, Loading } from '../../components/Status'
import { useT } from '../../i18n'

const STATUSES: MilestoneStatus['status'][] = ['todo', 'in_progress', 'done']

export function GroupProjectPage() {
  const { groupProjectId = '' } = useParams()
  const { data, error, isPending } = useGroupProject(groupProjectId)
  useDocumentTitle(data?.project.title)
  const setMilestone = useSetMilestone()
  const t = useT()
  if (isPending) return <Loading />
  if (error) return <ErrorMessage error={error} />
  const { project, milestones, contributions, groupProject } = data
  const statusOf = (id: string) => milestones.find((m) => m.milestoneId === id)?.status ?? 'todo'

  return (
    <div className="prose">
      <p className="muted small">
        <Link to="/time">{t('projects.group.team')}</Link> / {t('projects.group.crumb')}
      </p>
      <h1>{project.title}</h1>
      <p className="callout">
        {t.rich('projects.group.callout', {
          link: <Link to={`/projetos/${project.id}`}>{t('projects.group.fullProject')}</Link>,
        })}
      </p>
      <section aria-labelledby="gp-milestones">
        <h2 id="gp-milestones">{t('projects.group.milestones')}</h2>
        <ul className="list-plain">
          {project.milestones.map((m) => (
            <li key={m.id} className="row gp-milestone">
              <span>
                <strong>{m.title}</strong>
                {m.minutes && <span className="muted small"> · {t('projects.page.minutes', { minutes: m.minutes })}</span>}
              </span>
              <label className="visually-hidden" htmlFor={`ms-${m.id}`}>
                {t('projects.group.statusOf', { milestone: m.title })}
              </label>
              <select
                id={`ms-${m.id}`}
                className="gp-milestone-status"
                value={statusOf(m.id)}
                onChange={(e) => setMilestone.mutate({ id: groupProject.id, milestoneId: m.id, status: e.target.value })}
              >
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {t(`projects.group.status.${status}`)}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
        <ErrorMessage error={setMilestone.error} />
      </section>
      <section aria-labelledby="gp-contributions">
        <h2 id="gp-contributions">{t('projects.group.contributions')}</h2>
        {contributions.length === 0 ? (
          <EmptyState title={t('projects.group.emptyTitle')}>{t('projects.group.emptyBody')}</EmptyState>
        ) : (
          <ul className="list-plain">
            {contributions.map((c) => (
              <li key={c.id}>
                <strong>{c.title}</strong>
                <div className="muted small">
                  {c.authorName}
                  {c.milestoneId && <> · {project.milestones.find((m) => m.id === c.milestoneId)?.title}</>}
                </div>
                {c.url && (
                  <a href={c.url} target="_blank" rel="noopener noreferrer" className="small">
                    {c.url}
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <ContributionForm detail={data} />
    </div>
  )
}

function ContributionForm({ detail }: { detail: GroupProjectDetail }) {
  const create = useCreateEvidence()
  const empty = { milestoneId: '', title: '', kind: 'text' as Evidence['kind'], url: '', body: '', aiAssistance: '' }
  const [form, setForm] = useState(empty)
  const t = useT()

  function submit(e: FormEvent) {
    e.preventDefault()
    create.mutate(
      {
        projectId: detail.project.id,
        ...(form.milestoneId ? { milestoneId: form.milestoneId } : {}),
        groupId: detail.groupProject.groupId,
        visibility: 'group',
        kind: form.kind,
        title: form.title,
        ...(form.kind !== 'text' ? { url: form.url } : {}),
        ...(form.body ? { body: form.body } : {}),
        ...(form.aiAssistance ? { aiAssistance: form.aiAssistance } : {}),
      },
      { onSuccess: () => setForm(empty) },
    )
  }

  return (
    <form onSubmit={submit} className="panel stack gp-contribution-form" aria-label={t('projects.group.form')}>
      <h2 className="gp-form-title">{t('projects.group.form')}</h2>
      <Select label={t('projects.group.milestone')} value={form.milestoneId} onChange={(e) => setForm({ ...form, milestoneId: e.target.value })}>
        <option value="">{t('projects.group.noMilestone')}</option>
        {detail.project.milestones.map((m) => (
          <option key={m.id} value={m.id}>
            {m.title}
          </option>
        ))}
      </Select>
      <TextField label={t('projects.evidence.fieldTitle')} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <Select label={t('projects.evidence.kind')} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Evidence['kind'] })}>
        <option value="text">{t('projects.evidence.kinds.text')}</option>
        <option value="repository">{t('projects.evidence.kinds.repository')}</option>
        <option value="artifact">{t('projects.evidence.kinds.artifact')}</option>
      </Select>
      {form.kind !== 'text' && (
        <TextField label={t('projects.evidence.link')} type="url" required value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
      )}
      <MarkdownEditor label={t('projects.evidence.body')} placeholder={t('projects.group.bodyPlaceholder')} rows={5} value={form.body} onChange={(body) => setForm({ ...form, body })} />
      <TextArea label={t('projects.evidence.ai')} placeholder={t('projects.group.aiPlaceholder')} rows={2} value={form.aiAssistance} onChange={(e) => setForm({ ...form, aiAssistance: e.target.value })} />
      <ErrorMessage error={create.error} />
      <button type="submit" disabled={create.isPending}>
        {t('projects.group.submit')}
      </button>
      {create.isSuccess && <p className="success small">{t('projects.group.saved')}</p>}
    </form>
  )
}
