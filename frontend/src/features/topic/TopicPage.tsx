import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { useCourses, useRecordResourceEvent, useTopicPage, useTopicWorkspace } from '../../api/queries'
import type { Resource, Stage, TopicSummary, TopicWorkspace } from '../../api/types'
import { DeepDive, Kit } from '../../components/DrillDown'
import { InlineMarkdown, Markdown } from '../../components/Markdown'
import { ProgressTag } from '../../components/ProgressTag'
import { ResourceDetails } from '../../components/ResourceCard'
import { VideoList } from '../../components/VideoList'
import { useLocale, useT, type TFunction } from '../../i18n'
import { useLabels } from '../../lib/labels'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { useTopicTitles } from '../../lib/useTopicTitles'
import { ErrorMessage, Loading } from '../../components/Status'
import { TranslationNote, TranslationNotice } from '../../components/TranslationBadge'
import { contentLang, summarizeTranslation } from '../../lib/translation'
import { CourseItem } from '../courses/CourseCard'
import { EvidencePanel } from './EvidencePanel'
import { ExercisePanel } from './ExercisePanel'
import { SelfAssessmentPanel } from './SelfAssessmentPanel'

export function TopicPage() {
  const { topicId = '' } = useParams()
  const page = useTopicPage(topicId)
  const t = useT()
  const L = useLabels()
  const { locale } = useLocale()
  const topicTitle = useTopicTitles()
  const workspace = useTopicWorkspace(topicId)
  // Abrir e marcar como lido são registros diferentes, com confirmações diferentes.
  const open = useRecordResourceEvent()
  const finish = useRecordResourceEvent()
  const [openedId, setOpenedId] = useState<string | null>(null)
  useDocumentTitle(page.data?.topic.title)
  const evidenceTitle = useRef<HTMLInputElement>(null)
  const workHeading = useRef<HTMLHeadingElement>(null)
  const location = useLocation()
  const handledKey = useRef<string | null>(null)
  const loaded = !!page.data

  // O ScrollRestoration procura o #trabalho uma vez só, enquanto a página ainda carrega;
  // aqui, com os dados prontos, a página rola até a área de trabalho e foca o título dela.
  useEffect(() => {
    if (!loaded || location.hash !== '#trabalho' || handledKey.current === location.key) return
    handledKey.current = location.key
    document.getElementById('trabalho')?.scrollIntoView({ block: 'start' })
    workHeading.current?.focus({ preventScroll: true })
  }, [loaded, location.hash, location.key])

  if (page.isPending) return <Loading />
  if (page.error) return <ErrorMessage error={page.error} />
  const {
    topic,
    stage,
    startResource,
    deeperResources,
    videos,
    deepDiveResources,
    books,
    moreVideos,
    moreResources,
    prerequisites,
    unlocks,
    related,
    projects,
  } = page.data
  const ws = workspace.data
  // Campos que caíram no pt-BR (tradução missing ou fallback de um draft) recebem lang="pt-BR".
  const langOf = contentLang(topic.translation)
  const stageLang = contentLang(stage.translation)
  const step = ws ? currentStep(ws) : 'start'

  const openResource = (r: Resource) => () =>
    open.mutate({ resourceId: r.id, topicId: topic.id, kind: 'opened' }, { onSuccess: () => setOpenedId(r.id) })
  // Tópico sem tradução: o aviso da página já cobre os recursos dele, sem selo por recurso.
  const suppressBadges = topic.translation?.status === 'missing'
  const moreSummary = summarizeTranslation(moreResources, { suppress: suppressBadges })
  const deeperSummary = summarizeTranslation(deeperResources, { suppress: suppressBadges })
  const details = (r: Resource, showBadge = !suppressBadges) => (
    <ResourceDetails resource={r} onOpen={openResource(r)} opened={openedId === r.id} showTranslationBadge={showBadge} />
  )

  return (
    <div className="topic-page">
      <nav className="breadcrumb" aria-label={t('topic.breadcrumb')}>
        <ol>
          <li>{L.stageKind[stage.kind]}</li>
          <li>
            <Link to="/roadmap" lang={stageLang('title')}>
              {stageLabel(stage, t)}
            </Link>
          </li>
          <li>
            <span aria-current="page" lang={langOf('title')}>
              {topic.title}
            </span>
          </li>
        </ol>
      </nav>
      <div className="row topic-heading">
        <h1 lang={langOf('title')}>{topic.title}</h1>
        {ws && <ProgressTag status={ws.progress.status} />}
      </div>
      <TranslationNote translation={topic.translation} />

      <nav className="file-tabs" aria-label={t('topic.tabs.label')}>
        <a href="#objective-title">{t('topic.tabs.objective')}</a>
        {topic.kit.length > 0 && <a href="#kit-title">{t('topic.tabs.kit')}</a>}
        {startResource && <a href="#start-resource-title">{t('topic.tabs.start')}</a>}
        {videos.length > 0 && <a href="#videos-title">{t('topic.tabs.videos')}</a>}
        <a href="#trabalho">{t('topic.tabs.practice')}</a>
        {books.length > 0 && <a href="#books-title">{t('topic.tabs.books')}</a>}
      </nav>

      {/* Ordem do DOM = ordem no celular: essencial, trabalho, referência. No desktop, o trabalho vira coluna lateral. */}
      <div className="topic-layout">
        <article className="prose topic-essential">
          <section aria-labelledby="objective-title">
            <h2 id="objective-title" className="visually-hidden">
              {t('topic.objective.title')}
            </h2>
            <p className="next-action topic-objective" lang={langOf('objective')}>
              {topic.objective}
            </p>
            <p>
              <strong>{t('topic.objective.why')}</strong>{' '}
              <span lang={langOf('whyItMatters')}>
                <InlineMarkdown text={topic.whyItMatters} />
              </span>
            </p>
            {topic.firstAction && (
              <p>
                <strong>{t('topic.objective.firstAction')}</strong>{' '}
                <span lang={langOf('firstAction')}>
                  <InlineMarkdown text={topic.firstAction} />
                </span>
              </p>
            )}
          </section>

          <Kit items={topic.kit} langOf={langOf} />

          {topic.status === 'planned' && (
            <p className="callout callout-warning">{t('topic.planned')}</p>
          )}

          {ws && ws.missingPrerequisites.length > 0 && (
            <section className="callout topic-before" aria-labelledby="before-title">
              <h2 id="before-title">{t('topic.before.title')}</h2>
              <p>{t('topic.before.intro')}</p>
              <ul>
                {ws.missingPrerequisites.map((p) => (
                  <li key={p.topicId}>
                    {/* O workspace (/api/me) não tem ?lang: título pelo roadmap, no idioma do conteúdo. */}
                    <Link to={`/topicos/${p.topicId}`} lang={topicTitle.lang(p.topicId)}>
                      {topicTitle(p.topicId) || p.title}
                    </Link>
                    {p.firstAction && (
                      <span className="muted small">
                        {' '}
                        — {t('topic.before.startWith')}{' '}
                        <span lang={locale === 'pt-BR' ? undefined : 'pt-BR'}>
                          <InlineMarkdown text={p.firstAction} />
                        </span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {startResource && (
            <section className="panel topic-start" aria-labelledby="start-resource-title">
              <h2 id="start-resource-title">{t('topic.start.title')}</h2>
              {details(startResource)}
              <div className="row topic-start-actions">
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => finish.mutate({ resourceId: startResource.id, topicId: topic.id, kind: 'finished' })}
                  disabled={finish.isPending}
                >
                  {t('topic.start.markRead')}
                </button>
                <p role="status" className="success small">
                  {finish.isSuccess ? t('topic.start.readRecorded') : ''}
                </p>
              </div>
              <p className="hint">{t('topic.start.hint')}</p>
            </section>
          )}

          {videos.length > 0 && (
            <section className="topic-videos" aria-labelledby="videos-title">
              <h2 id="videos-title">{t('topic.videos.title')}</h2>
              <p className="muted small">{t('topic.videos.intro')}</p>
              <VideoList videos={videos} />
            </section>
          )}

          {topic.explanation && (
            // Aberta como os vídeos: faz parte do essencial, não do "para depois".
            <details open>
              <summary>{t('topic.explanation')}</summary>
              <div className="details-body" lang={langOf('explanation')}>
                <Markdown text={topic.explanation} />
              </div>
            </details>
          )}
          {topic.misconceptions.length > 0 && (
            <details>
              <summary>{t('topic.misconceptions')}</summary>
              <div className="details-body">
                <dl className="misconceptions">
                  {topic.misconceptions.map((m, i) => (
                    <div key={m.claim}>
                      <dt lang={langOf(`misconceptions[${i}].claim`)}>
                        <strong>“{m.claim}”</strong>
                      </dt>
                      <dd lang={langOf(`misconceptions[${i}].correction`)}>
                        <Markdown text={m.correction} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </details>
          )}
          {topic.exercise && (
            // A previsão fica só no formulário da prática ("Sua previsão"), sem repetir aqui.
            <details>
              <summary>
                {langOf('exercise.title')
                  ? t.rich('topic.exercise.summary', { title: <span lang="pt-BR">{topic.exercise.title}</span> })
                  : t('topic.exercise.summary', { title: topic.exercise.title })}
              </summary>
              <div className="details-body">
                <ol lang={langOf('exercise.steps')}>
                  {topic.exercise.steps.map((s) => (
                    <li key={s}>
                      <InlineMarkdown text={s} />
                    </li>
                  ))}
                </ol>
                <p>
                  <strong>{t('topic.exercise.check')}</strong>
                </p>
                <ul lang={langOf('exercise.checks')}>
                  {topic.exercise.checks.map((c) => (
                    <li key={c}>
                      <InlineMarkdown text={c} />
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          )}
          {topic.experiment && topic.experiment.steps.length > 0 && (
            <details>
              <summary>
                {langOf('experiment.title')
                  ? t.rich('topic.experiment.summary', { title: <span lang="pt-BR">{topic.experiment.title}</span> })
                  : t('topic.experiment.summary', { title: topic.experiment.title })}
              </summary>
              <div className="details-body">
                <ol lang={langOf('experiment.steps')}>
                  {topic.experiment.steps.map((s) => (
                    <li key={s}>
                      <InlineMarkdown text={s} />
                    </li>
                  ))}
                </ol>
                <p>
                  <strong>{t('topic.experiment.observe')}</strong>
                </p>
                <ul lang={langOf('experiment.observe')}>
                  {topic.experiment.observe.map((o) => (
                    <li key={o}>
                      <InlineMarkdown text={o} />
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          )}
          {topic.reflectionQuestions.length > 0 && (
            <details>
              <summary>{t('topic.reflection')}</summary>
              <div className="details-body">
                <ul lang={langOf('reflectionQuestions')}>
                  {topic.reflectionQuestions.map((q) => (
                    <li key={q}>
                      <InlineMarkdown text={q} />
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          )}
          {(topic.completionCriteria.length > 0 || topic.evidencePrompts.length > 0) && (
            <details>
              <summary>{t('topic.done.summary')}</summary>
              <div className="details-body">
                <ul lang={langOf('completionCriteria')}>
                  {topic.completionCriteria.map((c) => (
                    <li key={c}>
                      <InlineMarkdown text={c} />
                    </li>
                  ))}
                </ul>
                {topic.evidencePrompts.length > 0 && (
                  <>
                    <p>
                      <strong>{t('topic.done.evidence')}</strong>
                    </p>
                    <ul lang={langOf('evidencePrompts')}>
                      {topic.evidencePrompts.map((e) => (
                        <li key={e}>
                          <InlineMarkdown text={e} />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </details>
          )}
        </article>

        <aside id="trabalho" className="stack topic-work" aria-labelledby="work-title">
          <h2 id="work-title" ref={workHeading} tabIndex={-1} className="small muted topic-work-title">
            {t('topic.work.title')}
          </h2>
          {workspace.error && <ErrorMessage error={workspace.error} />}
          {ws && (
            <>
              <ExercisePanel
                topic={topic}
                stage={stage}
                attempts={ws.attempts}
                primaryStart={step === 'start'}
                onCompleted={() => evidenceTitle.current?.focus()}
              />
              <EvidencePanel topic={topic} workspace={ws} titleRef={evidenceTitle} primary={step === 'evidence'} />
              <SelfAssessmentPanel topicId={topic.id} history={ws.selfAssessments} />
            </>
          )}
        </aside>

        <div className="prose topic-reference">
          <DeepDive points={topic.deepDive} resources={deepDiveResources} langOf={langOf} />

          {books.length > 0 && (
            <section aria-labelledby="books-title">
              <h2 id="books-title">{t('topic.books.title')}</h2>
              <p className="muted small">{t('topic.books.intro')}</p>
              <ul className="book-list">
                {books.map((b) => (
                  <li key={b.id}>
                    <a href={b.url} target="_blank" rel="noopener noreferrer" className="book-title">
                      {b.title}
                      <span className="visually-hidden"> {t('common.newTab')}</span>
                    </a>
                    <div className="muted small">
                      {b.author} · {L.language[b.language]}
                    </div>
                    {b.section && <div className="small">{t('topic.books.chapter', { section: b.section })}</div>}
                    <div className="row book-tags">
                      <span className={`tag ${b.access === 'free' ? 'tag-success' : ''}`}>{L.access[b.access]}</span>
                      {b.priority === 'core' && <span className="tag tag-accent">{t('topic.books.recommended')}</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {moreVideos.length + moreResources.length > 0 && (
            <section aria-labelledby="more-title">
              <h2 id="more-title">{t('topic.more.title')}</h2>
              <p className="muted small">{t('topic.more.intro')}</p>
              {moreVideos.length > 0 && (
                <details>
                  <summary>{t('topic.more.videos', { count: moreVideos.length })}</summary>
                  <div className="details-body">
                    <VideoList videos={moreVideos} />
                  </div>
                </details>
              )}
              {moreResources.length > 0 && (
                <details>
                  <summary>{t('topic.more.resources', { count: moreResources.length })}</summary>
                  <div className="details-body">
                    <TranslationNotice status={moreSummary.notice} />
                    <ul className="list-plain">
                      {moreResources.map((r) => (
                        <li key={r.id}>{details(r, moreSummary.badgeFor(r.translation))}</li>
                      ))}
                    </ul>
                  </div>
                </details>
              )}
            </section>
          )}

          <TopicCourses topicId={topic.id} />

          {deeperResources.length > 0 && (
            <section aria-labelledby="deeper-title">
              <h2 id="deeper-title">{t('topic.deeper')}</h2>
              <TranslationNotice status={deeperSummary.notice} />
              <ul className="list-plain">
                {deeperResources.map((r) => (
                  <li key={r.id}>{details(r, deeperSummary.badgeFor(r.translation))}</li>
                ))}
              </ul>
            </section>
          )}

          <TopicLinks title={t('topic.links.prerequisites')} items={prerequisites} />
          <TopicLinks title={t('topic.links.unlocks')} items={unlocks} />
          <TopicLinks title={t('topic.links.related')} items={related} />
          {projects.length > 0 && (
            <section aria-labelledby="projects-title">
              <h2 id="projects-title">{t('topic.projects')}</h2>
              <ul>
                {projects.map((p) => (
                  <li key={p.id}>
                    <Link to={`/projetos/${p.id}`} lang={contentLang(p.translation)('title')}>
                      {p.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

type Step = 'start' | 'attempt' | 'evidence'

/** Passo atual do ciclo: decide qual botão da coluna de trabalho é o primário. */
function currentStep(ws: TopicWorkspace): Step {
  if (ws.attempts.some((a) => a.status === 'in_progress')) return 'attempt'
  if (ws.evidence.length > 0 || ws.attempts.some((a) => a.status === 'submitted')) return 'evidence'
  return 'start'
}

/** Nome da etapa na trilha: número no tronco comum; nos ramos, sem repetir o "Ramo:" do título. */
function stageLabel(stage: Stage, t: TFunction) {
  if (stage.kind === 'core') return t('topic.stage', { order: stage.order, title: stage.title })
  // O prefixo vem do conteúdo: "Ramo:" no pt-BR, "Branch:" no overlay em inglês.
  const title = stage.title.replace(/^(Ramo|Branch):\s*/, '')
  return title.charAt(0).toUpperCase() + title.slice(1)
}

/** Cursos completos que cobrem o tópico; sem nenhum, a seção some. */
function TopicCourses({ topicId }: { topicId: string }) {
  const { data } = useCourses({ topic: topicId })
  const t = useT()
  if (!data || data.length === 0) return null
  return (
    <section aria-labelledby="courses-title" className="topic-courses">
      <h2 id="courses-title">{t('topic.courses.title')}</h2>
      <p className="muted small">{t('topic.courses.intro')}</p>
      <ul className="list-plain course-items">
        {data.map((c) => (
          <CourseItem key={c.id} course={c} />
        ))}
      </ul>
      <p className="small">
        <Link to="/cursos">{t('topic.courses.all')}</Link>
      </p>
    </section>
  )
}

function TopicLinks({ title, items }: { title: string; items: TopicSummary[] }) {
  if (items.length === 0) return null
  return (
    <section aria-label={title}>
      <h2>{title}</h2>
      <ul>
        {items.map((t) => (
          <li key={t.id}>
            <Link to={`/topicos/${t.id}`} lang={contentLang(t.translation)('title')}>
              {t.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
