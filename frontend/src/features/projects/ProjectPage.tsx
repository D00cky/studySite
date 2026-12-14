import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { useCreateEvidence, useGroupProjects, useMe, usePolicies, useProject, useStartGroupProject } from '../../api/queries'
import type { Evidence, Me, Milestone, Project } from '../../api/types'
import { Select, TextArea, TextField } from '../../components/Field'
import { InlineMarkdown, Markdown } from '../../components/Markdown'
import { MarkdownEditor } from '../../components/MarkdownEditor'
import { ErrorMessage, Loading } from '../../components/Status'
import { TranslationNote } from '../../components/TranslationBadge'
import { useT } from '../../i18n'
import { contentLang, type ContentLangOf } from '../../lib/translation'
import { useTopicTitles } from '../../lib/useTopicTitles'

export function ProjectPage() {
  const { projectId = '' } = useParams()
  const { data, error, isPending } = useProject(projectId)
  useDocumentTitle(data?.title)
  const topicTitle = useTopicTitles()
  const t = useT()
  if (isPending) return <Loading />
  if (error) return <ErrorMessage error={error} />
  const p = data
  // Campos que caíram no pt-BR (tradução missing ou fallback de um draft) recebem lang="pt-BR".
  const langOf = contentLang(p.translation)
  return (
    <div className="prose">
      <p className="muted small">
        <Link to="/projetos">{t('projects.page.back')}</Link>
      </p>
      <div className="row project-heading">
        <h1 lang={langOf('title')}>{p.title}</h1>
      </div>
      <TranslationNote translation={p.translation} />
      {p.status === 'planned' && (
        <p className="callout callout-warning">{t('projects.page.planned')}</p>
      )}
      <p className="next-action project-question" lang={langOf('question')}>
        {p.question}
      </p>
      <StartSection project={p} />
      <h2>{t('projects.page.minimal')}</h2>
      <div lang={langOf('minimalVersion')}>
        <Markdown text={p.minimalVersion} />
      </div>
      {p.prerequisites.length > 0 && (
        <p className="small">
          <span className="muted">{t('projects.page.prerequisites')}</span>{' '}
          {p.prerequisites.map((id, i) => (
            <span key={id}>
              {i > 0 && ', '}
              <Link to={`/topicos/${id}`}>{topicTitle(id)}</Link>
            </span>
          ))}
        </p>
      )}
      <PracticeSection project={p} langOf={langOf} />
      <MilestoneList project={p} langOf={langOf} />
      <ListDetails title={t('projects.page.constraints')} items={p.constraints} lang={langOf('constraints')} />
      <ListDetails title={t('projects.page.extensions')} items={p.extensions} lang={langOf('extensions')} />
      <ListDetails title={t('projects.page.edgeCases')} items={p.edgeCases} lang={langOf('edgeCases')} />
      <ListDetails title={t('projects.page.failureExperiments')} items={p.failureExperiments} lang={langOf('failureExperiments')} />
      <ListDetails title={t('projects.page.tools')} items={p.tools} lang={langOf('tools')} />
      <ListDetails title={t('projects.page.acceptance')} items={p.acceptanceCriteria} lang={langOf('acceptanceCriteria')} />
      <ListDetails title={t('projects.page.evidence')} items={p.evidence} lang={langOf('evidence')} />
      <ListDetails title={t('projects.page.reviewQuestions')} items={p.reviewQuestions} lang={langOf('reviewQuestions')} />
    </div>
  )
}

/** Prática deliberada antes de construir: redigitar uma referência real (método inspirado no Akita). */
function PracticeSection({ project, langOf }: { project: Project; langOf: ContentLangOf }) {
  const { data: policies } = usePolicies()
  const t = useT()
  if (!project.practice) return null
  const method = policies?.practiceMethod
  return (
    <section className="terminal practice" aria-labelledby="practice-title">
      <div className="terminal-bar" aria-hidden="true">
        <span className="dot dot-red" />
        <span className="dot dot-yellow" />
        <span className="dot dot-green" />
        <span className="terminal-title">{t('projects.practice.tab')}</span>
      </div>
      <div className="terminal-body">
        <h2 id="practice-title">{t('projects.practice.title')}</h2>
        <div lang={langOf('practice.guidance')}>
          <Markdown text={project.practice.guidance} />
        </div>
        <p className="terminal-comment">{t('projects.practice.comment')}</p>
        <ul className="list-plain">
          {project.practice.references.map((r) => (
            <li key={r.url}>
              <a href={r.url} target="_blank" rel="noopener noreferrer">
                {r.title}
                <span className="visually-hidden"> {t('common.newTab')}</span>
              </a>
              <div className="muted small">
                {r.author}
                {r.language && <> · {r.language}</>}
                {r.license && <> · {t('projects.practice.license', { license: r.license })}</>}
              </div>
            </li>
          ))}
        </ul>
        {method && (
          <>
            <ol className="method-steps">
              {method.steps.map((s) => (
                <li key={s.id}>
                  <strong>{s.title}</strong>
                </li>
              ))}
            </ol>
            <p className="small">
              <Link to="/como-estudamos#pratica">{t('projects.practice.method')}</Link>
            </p>
          </>
        )}
      </div>
    </section>
  )
}

function MilestoneList({ project, langOf }: { project: Project; langOf: ContentLangOf }) {
  const t = useT()
  return (
    <section aria-labelledby="milestones-title">
      <h2 id="milestones-title">{t('projects.page.milestones')}</h2>
      <ol>
        {project.milestones.map((m) => (
          <li key={m.id}>
            <strong lang={langOf(`milestones[${m.id}].title`)}>{m.title}</strong>
            {m.minutes && <span className="muted small"> · {t('projects.page.minutes', { minutes: m.minutes })}</span>}
            {m.description && (
              <div className="small" lang={langOf(`milestones[${m.id}].description`)}>
                {/* Markdown de bloco: os labs de Blue/Red Team trazem arquivos e logs como blocos de código. */}
                <Markdown text={m.description} codeLabel={t('projects.page.milestoneCode', { milestone: m.title })} />
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

function ListDetails({ title, items, lang }: { title: string; items: string[]; lang?: string }) {
  if (items.length === 0) return null
  return (
    <details>
      <summary>{title}</summary>
      <ul className="details-body" lang={lang}>
        {items.map((i) => (
          <li key={i}>
            <InlineMarkdown text={i} />
          </li>
        ))}
      </ul>
    </details>
  )
}

/** CTA do projeto: com grupo, começa (ou abre) o projeto do grupo; sem grupo, começa pelo primeiro marco. */
function StartSection({ project }: { project: Project }) {
  const { data: me } = useMe()
  const t = useT()
  if (!me) return null
  return (
    <section className="panel project-start" aria-labelledby="start-title">
      <h2 id="start-title">{t('projects.start.title')}</h2>
      {me.groups.length > 0 ? <StartInGroup project={project} groups={me.groups} /> : <StartSolo project={project} />}
    </section>
  )
}

function StartInGroup({ project, groups }: { project: Project; groups: Me['groups'] }) {
  const [groupId, setGroupId] = useState(groups[0].id)
  const { data: started, isPending, error } = useGroupProjects(groupId)
  const start = useStartGroupProject(groupId)
  const navigate = useNavigate()
  const t = useT()
  const groupName = groups.find((g) => g.id === groupId)?.name
  // O banco aceita um projeto por grupo: se já existe, abrimos o existente em vez de criar outro.
  const existing = started?.find((gp) => gp.project.id === project.id)

  return (
    <div className="stack">
      {groups.length > 1 && (
        <Select label={t('projects.start.group')} value={groupId} onChange={(e) => setGroupId(e.target.value)}>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
      )}
      {isPending ? (
        <Loading variant="lines" count={1} />
      ) : error ? (
        <ErrorMessage error={error} />
      ) : existing ? (
        <>
          <p className="hint">{t('projects.start.alreadyStarted', { group: groupName ?? '' })}</p>
          <p className="project-start-actions">
            <Link className="button" to={`/projetos-do-grupo/${existing.groupProject.id}`}>
              {t('projects.start.openInTeam')}
            </Link>
          </p>
        </>
      ) : (
        <>
          <p className="hint">{t('projects.start.createHint', { group: groupName ?? '' })}</p>
          <p className="project-start-actions">
            <button
              type="button"
              disabled={start.isPending}
              onClick={() =>
                start.mutate({ projectId: project.id }, { onSuccess: (d) => navigate(`/projetos-do-grupo/${d.groupProject.id}`) })
              }
            >
              {t('projects.start.startInTeam')}
            </button>
          </p>
          <ErrorMessage error={start.error} />
        </>
      )}
    </div>
  )
}

function StartSolo({ project }: { project: Project }) {
  const [open, setOpen] = useState(false)
  const first = project.milestones[0]
  const t = useT()
  return (
    <div className="stack">
      {first ? (
        <>
          <p className="hint">{t('projects.start.soloHint')}</p>
          {!open && (
            <p className="project-start-actions">
              <button type="button" onClick={() => setOpen(true)}>
                {/* O primeiro marco é sempre o 0 (m0-redigitar); o id técnico fica fora da tela. */}
                {t('projects.start.firstMilestone', { title: first.title })}
              </button>
            </p>
          )}
        </>
      ) : (
        <p className="hint">{t('projects.start.noMilestones')}</p>
      )}
      <p className="small">
        {t.rich('projects.start.withOthers', { link: <Link to="/time">{t('projects.start.joinGroup')}</Link> })}
      </p>
      {first && open && <MilestoneEvidenceForm id="first-milestone" project={project} milestone={first} />}
    </div>
  )
}

/** Evidência individual ligada a um marco (POST /api/evidence com projectId e milestoneId). */
function MilestoneEvidenceForm({ id, project, milestone }: { id: string; project: Project; milestone: Milestone }) {
  const create = useCreateEvidence()
  const empty = { title: '', kind: 'text' as Evidence['kind'], url: '', body: '', aiAssistance: '' }
  const [form, setForm] = useState(empty)
  const titleRef = useRef<HTMLInputElement>(null)
  const t = useT()

  // Ao abrir, o foco vai para o primeiro campo.
  useEffect(() => titleRef.current?.focus(), [])

  function submit(e: FormEvent) {
    e.preventDefault()
    create.mutate(
      {
        projectId: project.id,
        milestoneId: milestone.id,
        kind: form.kind,
        visibility: 'private',
        title: form.title,
        ...(form.kind !== 'text' ? { url: form.url } : {}),
        ...(form.body ? { body: form.body } : {}),
        ...(form.aiAssistance ? { aiAssistance: form.aiAssistance } : {}),
      },
      { onSuccess: () => setForm(empty) },
    )
  }

  return (
    <form id={id} onSubmit={submit} className="stack project-milestone-form" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`}>{t('projects.evidence.title', { milestone: milestone.title })}</h3>
      {milestone.description && (
        <div className="small">
          <Markdown text={milestone.description} codeLabel={t('projects.page.milestoneCode', { milestone: milestone.title })} />
        </div>
      )}
      <p className="hint">{t('projects.evidence.hint')}</p>
      <TextField ref={titleRef} label={t('projects.evidence.fieldTitle')} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <Select label={t('projects.evidence.kind')} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Evidence['kind'] })}>
        <option value="text">{t('projects.evidence.kinds.text')}</option>
        <option value="repository">{t('projects.evidence.kinds.repository')}</option>
        <option value="artifact">{t('projects.evidence.kinds.artifact')}</option>
      </Select>
      {form.kind !== 'text' && (
        <TextField label={t('projects.evidence.link')} type="url" required value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
      )}
      <MarkdownEditor label={t('projects.evidence.body')} placeholder={t('projects.evidence.bodyPlaceholder')} rows={5} value={form.body} onChange={(body) => setForm({ ...form, body })} />
      <TextArea label={t('projects.evidence.ai')} rows={2} value={form.aiAssistance} onChange={(e) => setForm({ ...form, aiAssistance: e.target.value })} />
      <ErrorMessage error={create.error} />
      <button type="submit" disabled={create.isPending}>
        {t('projects.evidence.submit')}
      </button>
      {create.isSuccess && (
        <p className="success small" role="status">
          {t('projects.evidence.saved')}
        </p>
      )}
    </form>
  )
}
