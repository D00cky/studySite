import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useContinue, useMyProgress, useRoadmap } from '../../api/queries'
import type { ProgressStatus, Stage, TopicSummary } from '../../api/types'
import { Select, TextField } from '../../components/Field'
import { ErrorMessage, Loading } from '../../components/Status'
import { ProgressTag } from '../../components/ProgressTag'
import { useT } from '../../i18n'
import { stageTitle } from '../../lib/stageTitle'
import { matches } from '../../lib/text'
import { RoadmapGraph } from './RoadmapGraph'
import { RoadmapList } from './RoadmapList'
import { RoadmapTrail } from './RoadmapTrail'
import { TopicDrawer } from './TopicDrawer'

/** Ordem do ciclo, usada na legenda: cada estado no seu item. */
const PROGRESS_ORDER: ProgressStatus[] = ['not_started', 'exploring', 'practicing', 'evidence', 'demonstrated']

export function RoadmapPage() {
  const t = useT()
  const { data, error, isPending } = useRoadmap()
  const { data: progress = {} } = useMyProgress()
  const [params, setParams] = useSearchParams()
  const { data: continueView } = useContinue()
  // Lista é a visão primária (CLAUDE.md); Trilha e Grafo ficam na URL.
  const visao = params.get('visao')
  const view = visao === 'grafo' ? 'graph' : visao === 'trilha' ? 'trail' : 'list'
  const nextTopicId = continueView?.suggestedTopic?.topicId ?? continueView?.nextAction.topicId
  // Tópico aberto no painel e o botão que o abriu (recebe o foco de volta).
  const [opened, setOpened] = useState<{ id: string; trigger: HTMLElement } | null>(null)
  const selected = opened?.id ?? null
  const select = useCallback((id: string, trigger: HTMLElement) => setOpened({ id, trigger }), [])
  // O foco volta ao gatilho no próprio drawer, depois que o fundo deixa de ser inerte.
  const closeDrawer = useCallback(() => setOpened(null), [])
  const [query, setQuery] = useState('')
  const [selectedStage, setStageId] = useState('')
  const [authoredOnly, setAuthoredOnly] = useState(false)

  const areas = useMemo(() => data?.areas ?? [], [data])
  // Filtro de área na URL (?area=cyber); id desconhecido vale como "todas".
  const areaParam = params.get('area') ?? ''
  const areaId = areas.some((a) => a.id === areaParam) ? areaParam : ''
  const sortedStages = useMemo<Stage[]>(() => [...(data?.stages ?? [])].sort((a, b) => a.order - b.order), [data])
  const areaStages = useMemo(() => sortedStages.filter((s) => !areaId || s.area === areaId), [sortedStages, areaId])
  // Etapa escolhida fora da área escolhida não filtra nada (o seletor volta a "Todas").
  const stageId = areaStages.some((s) => s.id === selectedStage) ? selectedStage : ''

  const visible = useMemo<TopicSummary[]>(() => {
    const inArea = new Set(areaStages.map((s) => s.id))
    return (data?.topics ?? []).filter(
      (topic) =>
        inArea.has(topic.stage) &&
        (!stageId || topic.stage === stageId) &&
        (!authoredOnly || topic.status === 'authored') &&
        matches(query, topic.title, topic.objective, topic.id),
    )
  }, [data, areaStages, query, stageId, authoredOnly])

  const filtering = query.trim() !== '' || stageId !== '' || authoredOnly

  // Etapa atual: a do tópico "Próximo"; sem sugestão, a primeira do tronco com algo por demonstrar.
  const currentStageId = useMemo(() => {
    const all = data?.topics ?? []
    const fromNext = all.find((topic) => topic.id === nextTopicId)?.stage
    if (fromNext) return fromNext
    return sortedStages.find(
      (s) => s.kind === 'core' && all.some((topic) => topic.stage === s.id && progress[topic.id]?.status !== 'demonstrated'),
    )?.id
  }, [data, nextTopicId, sortedStages, progress])

  function setArea(next: string) {
    const p = new URLSearchParams(params)
    if (next) p.set('area', next)
    else p.delete('area')
    setParams(p, { replace: true })
  }

  function setView(next: 'trail' | 'list' | 'graph') {
    const p = new URLSearchParams(params)
    if (next === 'graph') p.set('visao', 'grafo')
    else if (next === 'trail') p.set('visao', 'trilha')
    else p.delete('visao')
    setParams(p, { replace: true })
  }

  return (
    <>
      <header className="page-hero">
        <p className="eyebrow">{t('roadmap.eyebrow')}</p>
        <h1>{t('roadmap.title')}</h1>
        <p className="prose">{t('roadmap.intro')}</p>
        <ul className="legend" aria-label={t('roadmap.legend')}>
          {PROGRESS_ORDER.map((status) => (
            <li key={status}>
              <ProgressTag status={status} />
            </li>
          ))}
          <li>
            <span className="tag">{t('roadmap.plannedLesson')}</span>
          </li>
          <li>
            <span className="next-marker" aria-hidden="true">
              {t('roadmap.next')}
            </span>
            {t('roadmap.nextSuggested')}
          </li>
        </ul>
      </header>
      {isPending && <Loading />}
      <ErrorMessage error={error} />
      {data && (
        <>
          <div className="filters">
            <TextField
              label={t('roadmap.filters.search')}
              type="search"
              prefix="❯"
              placeholder={t('roadmap.filters.searchPlaceholder')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Select label={t('roadmap.filters.area')} value={areaId} onChange={(e) => setArea(e.target.value)}>
              <option value="">{t('roadmap.filters.allAreas')}</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </Select>
            <Select label={t('roadmap.filters.stage')} value={stageId} onChange={(e) => setStageId(e.target.value)}>
              <option value="">{t('roadmap.filters.allStages')}</option>
              {areaStages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.kind === 'core' ? `${s.order}. ${s.title}` : stageTitle(s)}
                </option>
              ))}
            </Select>
            <label className="choice">
              <input type="checkbox" checked={authoredOnly} onChange={(e) => setAuthoredOnly(e.target.checked)} />
              <span>{t('roadmap.filters.authoredOnly')}</span>
            </label>
            <div className="segmented" role="group" aria-label={t('roadmap.filters.view')}>
              <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>
                {t('roadmap.filters.list')}
              </button>
              <button type="button" aria-pressed={view === 'trail'} onClick={() => setView('trail')}>
                {t('roadmap.filters.trail')}
              </button>
              <button type="button" aria-pressed={view === 'graph'} onClick={() => setView('graph')}>
                {t('roadmap.filters.graph')}
              </button>
            </div>
          </div>
          <p role="status" className="muted small">
            {t('roadmap.topicCount', { count: visible.length })}
          </p>
          {view === 'trail' && (
            <RoadmapTrail
              areas={areas}
              stages={sortedStages}
              topics={visible}
              progress={progress}
              nextTopicId={nextTopicId}
              selectedId={selected}
              onSelect={select}
            />
          )}
          {view === 'list' && (
            <RoadmapList
              areas={areas}
              stages={sortedStages}
              topics={visible}
              progress={progress}
              nextTopicId={nextTopicId}
              currentStageId={currentStageId}
              expandAll={filtering}
              onSelect={select}
            />
          )}
          {view === 'graph' && (
            <RoadmapGraph
              areas={areas}
              stages={sortedStages}
              topics={visible}
              allTopics={data.topics}
              progress={progress}
              nextTopicId={nextTopicId}
            />
          )}
          {view !== 'graph' && opened && (
            <TopicDrawer
              topicId={opened.id}
              title={data.topics.find((topic) => topic.id === opened.id)?.title ?? opened.id}
              progress={progress[opened.id]}
              returnFocusTo={opened.trigger}
              onClose={closeDrawer}
            />
          )}
        </>
      )}
    </>
  )
}
