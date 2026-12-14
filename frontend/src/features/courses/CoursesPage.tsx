import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useContinue, useCourses, useMyProgress, useRoadmap } from '../../api/queries'
import type { Course, Stage } from '../../api/types'
import { Select } from '../../components/Field'
import { EmptyState, ErrorMessage, Loading } from '../../components/Status'
import { StageTitle } from '../../components/TopicTitle'
import { TranslationNotice } from '../../components/TranslationBadge'
import { useT, type TFunction } from '../../i18n'
import { useLabels } from '../../lib/labels'
import { stageTitle } from '../../lib/stageTitle'
import { summarizeTranslation } from '../../lib/translation'
import { useTopicTitles } from '../../lib/useTopicTitles'
import { curriculumPosition } from '../home/derive'
import { CourseCard } from './CourseCard'

/** Parâmetros da URL: ?etapa=&idioma=&acesso= */
const PARAM = { stage: 'etapa', language: 'idioma', access: 'acesso' } as const

/**
 * "Etapa 3 · C e compilação" no tronco; nos ramos, o nome sem "Ramo: " ("Fundamentos de frontend").
 * O título entra como elemento: leva lang="pt-BR" quando caiu no fallback.
 */
const stageName = (s: Stage, t: TFunction) =>
  s.kind === 'core' ? t.rich('courses.stageName', { order: s.order, title: <StageTitle stage={s} /> }) : <StageTitle stage={s} text={stageTitle} />

/** Ordem do currículo: tronco comum pela ordem, depois os ramos. */
const byCurriculum = (a: Stage, b: Stage) => (a.kind === b.kind ? a.order - b.order : a.kind === 'core' ? -1 : 1)

interface Group {
  stage: Stage
  current: boolean
  courses: Course[]
}

/**
 * Até quantos grupos visíveis a página mostra tudo aberto. Regra dos grupos recolhíveis:
 * - o grupo "Sua etapa atual" fica sempre aberto (não é <details>);
 * - os demais viram <details> fechados, com "Etapa N · Título — k cursos" no resumo;
 * - com o filtro de etapa, ou quando os filtros deixam no máximo OPEN_ALL_MAX_GROUPS grupos,
 *   todos os grupos visíveis abrem (o resultado do filtro não fica escondido);
 * - sem etapa atual (ainda sem sugestão), o primeiro grupo abre, para a página não começar vazia.
 */
const OPEN_ALL_MAX_GROUPS = 2

/**
 * Cursos completos e gratuitos agrupados por etapa. Cada curso aparece uma vez só: no grupo
 * da etapa atual, se a cobrir, senão na primeira etapa dele pela ordem do currículo.
 */
export function CoursesPage() {
  const [params, setParams] = useSearchParams()
  const filters = {
    stage: params.get(PARAM.stage) ?? '',
    language: params.get(PARAM.language) ?? '',
    access: params.get(PARAM.access) ?? '',
  }
  const { data: courses, error, isPending } = useCourses()
  const { data: roadmap } = useRoadmap()
  const { data: progress } = useMyProgress()
  const { data: next } = useContinue()
  const topicTitle = useTopicTitles()
  const t = useT()
  const L = useLabels()

  // Mesma regra de "Onde você está" na home: a etapa do tópico sugerido (ou da próxima ação).
  const currentStageId = useMemo(() => {
    if (!progress || !next) return undefined
    return curriculumPosition(roadmap, progress, next.suggestedTopic?.topicId ?? next.nextAction.topicId)?.stage.id
  }, [roadmap, progress, next])

  const stages = useMemo(() => [...(roadmap?.stages ?? [])].sort(byCurriculum), [roadmap])
  const stagesLabel = (ids: string[]) =>
    stages
      .filter((s) => ids.includes(s.id))
      .map((s) => (s.kind === 'core' ? String(s.order) : t('courses.branchShort', { title: s.title.replace(/^(Ramo|Branch):\s*/, '') })))
      .join(', ')

  const filtered = (courses ?? []).filter(
    (c) =>
      (!filters.stage || c.stages.includes(filters.stage)) &&
      (!filters.language || c.language === filters.language) &&
      (!filters.access || c.access === filters.access),
  )

  const groups: Group[] = []
  if (roadmap) {
    const home = (c: Course) => {
      if (filters.stage) return filters.stage
      if (currentStageId && c.stages.includes(currentStageId)) return currentStageId
      return stages.find((s) => c.stages.includes(s.id))?.id
    }
    for (const stage of stages) {
      const list = filtered.filter((c) => home(c) === stage.id)
      if (list.length > 0) groups.push({ stage, current: stage.id === currentStageId, courses: list })
    }
    groups.sort((a, b) => Number(b.current) - Number(a.current))
  }

  const openAll = filters.stage !== '' || groups.length <= OPEN_ALL_MAX_GROUPS
  const hasCurrent = groups.some((g) => g.current)

  function setFilter(key: keyof typeof PARAM, value: string) {
    const nextParams = new URLSearchParams(params)
    if (value) nextParams.set(PARAM[key], value)
    else nextParams.delete(PARAM[key])
    setParams(nextParams, { replace: true })
  }

  const core = stages.filter((s) => s.kind === 'core')
  const branches = stages.filter((s) => s.kind === 'branch')

  return (
    <div className="courses-page">
      <header className="page-hero">
        <h1>{t('courses.title')}</h1>
        <p className="prose">{t('courses.intro')}</p>
      </header>

      <form className="filters" aria-label={t('courses.filters.label')} onSubmit={(e) => e.preventDefault()}>
        <Select label={t('courses.filters.stage')} value={filters.stage} onChange={(e) => setFilter('stage', e.target.value)}>
          <option value="">{t('courses.filters.allFem')}</option>
          <optgroup label={t('courses.filters.core')}>
            {core.map((s) => (
              <option key={s.id} value={s.id}>
                {s.order}. {s.title}
              </option>
            ))}
          </optgroup>
          {branches.length > 0 && (
            <optgroup label={t('courses.filters.branches')}>
              {branches.map((s) => (
                <option key={s.id} value={s.id}>
                  {stageTitle(s)}
                </option>
              ))}
            </optgroup>
          )}
        </Select>
        <Select label={t('courses.filters.language')} value={filters.language} onChange={(e) => setFilter('language', e.target.value)}>
          <option value="">{t('courses.filters.all')}</option>
          {Object.entries(L.language).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <Select label={t('courses.filters.access')} value={filters.access} onChange={(e) => setFilter('access', e.target.value)}>
          <option value="">{t('courses.filters.all')}</option>
          {Object.entries(L.courseAccess).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      </form>

      {(isPending || (courses && !roadmap)) && <Loading variant="cards" count={4} label={t('courses.loading')} />}
      <ErrorMessage error={error} />
      {courses && roadmap && (
        <>
          <p role="status" className="muted small courses-count">
            {t('courses.count', { count: filtered.length })}
          </p>
          {groups.length === 0 ? (
            <EmptyState title={t('courses.emptyTitle')} action={{ to: '/cursos', label: t('courses.clearFilters') }}>
              {t('courses.emptyBody')}
            </EmptyState>
          ) : (
            groups.map((g, i) => {
              const titleId = `cursos-${g.stage.id}`
              const summary = summarizeTranslation(g.courses)
              const grid = (
                <>
                  <TranslationNotice status={summary.notice} />
                  <ul className="list-plain course-grid">
                    {g.courses.map((c) => (
                      <li key={c.id}>
                        <CourseCard
                          course={c}
                          topicTitle={topicTitle}
                          stagesLabel={stagesLabel}
                          showTranslationBadge={summary.badgeFor(c.translation)}
                        />
                      </li>
                    ))}
                  </ul>
                </>
              )
              if (g.current) {
                return (
                  <section key={g.stage.id} className="course-group" aria-labelledby={titleId}>
                    <h2 id={titleId} className="course-group-title">
                      {stageName(g.stage, t)}{' '}
                      <span className="tag tag-accent">{t('courses.currentStage')}</span>
                    </h2>
                    {grid}
                  </section>
                )
              }
              return (
                <section key={g.stage.id} className="course-group is-folded" aria-labelledby={titleId}>
                  <details className="course-fold" open={openAll || (!hasCurrent && i === 0)}>
                    <summary>
                      <span className="course-fold-head">
                        <h2 id={titleId} className="course-group-title">
                          {stageName(g.stage, t)}
                        </h2>
                        {g.stage.kind === 'branch' && <span className="tag">{L.stageKind.branch}</span>}
                        <span className="course-fold-count">{` — ${t('courses.count', { count: g.courses.length })}`}</span>
                      </span>
                    </summary>
                    <div className="course-fold-body">{grid}</div>
                  </details>
                </section>
              )
            })
          )}
          <p className="small muted">
            {t('courses.missing')} <Link to="/recursos">{t('courses.seeResources')}</Link>.
          </p>
        </>
      )}
    </div>
  )
}
