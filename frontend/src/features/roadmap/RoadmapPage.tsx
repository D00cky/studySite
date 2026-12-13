import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useContinue, useMyProgress, useRoadmap } from '../../api/queries'
import type { ProgressStatus, Stage, TopicSummary } from '../../api/types'
import { TextField } from '../../components/Field'
import { ErrorMessage, Loading } from '../../components/Status'
import { ProgressTag } from '../../components/ProgressTag'
import { useT } from '../../i18n'
import { matches } from '../../lib/text'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { currentStageId as findCurrentStage } from './currentStage'
import { RoadmapGraph } from './RoadmapGraph'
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
  // A Trilha é a visão primária (sem parâmetro); só ?visao=grafo troca. URLs antigas
  // (?visao=lista, ?visao=trilha) continuam abrindo a Trilha.
  const view = params.get('visao') === 'grafo' ? 'graph' : 'trail'
  const nextTopicId = continueView?.suggestedTopic?.topicId ?? continueView?.nextAction.topicId
  // Tópico aberto no painel e o botão que o abriu (recebe o foco de volta).
  const [opened, setOpened] = useState<{ id: string; trigger: HTMLElement } | null>(null)
  const selected = opened?.id ?? null
  const select = useCallback((id: string, trigger: HTMLElement) => setOpened({ id, trigger }), [])
  // O foco volta ao gatilho no próprio drawer, depois que o fundo deixa de ser inerte.
  const closeDrawer = useCallback(() => setOpened(null), [])
  const [query, setQuery] = useState('')
  const wide = useMediaQuery('(min-width: 56rem)')

  const areas = useMemo(() => data?.areas ?? [], [data])
  // Filtro de área na URL (?area=cyber); id desconhecido vale como "todas".
  const areaParam = params.get('area') ?? ''
  const areaId = areas.some((a) => a.id === areaParam) ? areaParam : ''
  const sortedStages = useMemo<Stage[]>(() => [...(data?.stages ?? [])].sort((a, b) => a.order - b.order), [data])
  const areaStages = useMemo(() => sortedStages.filter((s) => !areaId || s.area === areaId), [sortedStages, areaId])

  const searching = query.trim() !== ''
  const visible = useMemo<TopicSummary[]>(() => {
    const inArea = new Set(areaStages.map((s) => s.id))
    return (data?.topics ?? []).filter((topic) => inArea.has(topic.stage) && matches(query, topic.title, topic.objective, topic.id))
  }, [data, areaStages, query])

  const currentStageId = useMemo(
    () => findCurrentStage(sortedStages, data?.topics ?? [], progress, nextTopicId),
    [data, sortedStages, progress, nextTopicId],
  )

  function setArea(next: string) {
    const p = new URLSearchParams(params)
    if (next) p.set('area', next)
    else p.delete('area')
    setParams(p, { replace: true })
  }

  function setView(next: 'trail' | 'graph') {
    const p = new URLSearchParams(params)
    if (next === 'graph') p.set('visao', 'grafo')
    else p.delete('visao')
    setParams(p, { replace: true })
  }

  return (
    <>
      <header className="page-hero">
        <p className="eyebrow">{t('roadmap.eyebrow')}</p>
        <h1>{t('roadmap.title')}</h1>
        <p className="prose">{t('roadmap.intro')}</p>
      </header>
      {isPending && <Loading />}
      <ErrorMessage error={error} />
      {data && (
        <>
          {/* Barra compacta: visão, área, busca e a legenda sob demanda. */}
          <div className="roadmap-toolbar">
            <div className="segmented" role="group" aria-label={t('roadmap.filters.view')}>
              <button type="button" aria-pressed={view === 'trail'} onClick={() => setView('trail')}>
                {t('roadmap.filters.trail')}
              </button>
              <button type="button" aria-pressed={view === 'graph'} onClick={() => setView('graph')}>
                {t('roadmap.filters.graph')}
              </button>
            </div>
            {/* Filtro, não troca de painel: botões de alternância, não role="tab". */}
            <div className="area-tabs" role="group" aria-label={t('roadmap.filters.area')}>
              <button type="button" aria-pressed={areaId === ''} onClick={() => setArea('')}>
                {t('roadmap.filters.allAreas')}
              </button>
              {areas.map((a) => (
                <button key={a.id} type="button" className={`area-${a.id}`} aria-pressed={areaId === a.id} onClick={() => setArea(a.id)}>
                  <span className="area-dot" aria-hidden="true" />
                  {a.title}
                </button>
              ))}
            </div>
            <div className="roadmap-search">
              <TextField
                label={t('roadmap.filters.search')}
                type="search"
                placeholder={t('roadmap.filters.searchPlaceholder')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <details className="legend-details">
              <summary>{t('roadmap.legendTitle')}</summary>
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
              <p className="muted small legend-note">{t('roadmap.legendNote')}</p>
            </details>
          </div>
          {/* A região viva existe sempre; o texto só aparece com busca ativa, para não virar ruído. */}
          <p role="status" className="muted small roadmap-count">
            {searching ? t('roadmap.topicsFound', { count: visible.length }) : ''}
          </p>
          {view === 'trail' && (
            <RoadmapTrail
              // Remonta ao entrar e sair da busca: o que foi aberto/fechado vale por modo.
              key={searching ? 'busca' : 'trilha'}
              searching={searching}
              areas={areas}
              stages={sortedStages}
              topics={visible}
              progress={progress}
              nextTopicId={nextTopicId}
              currentStageId={currentStageId}
              selectedId={selected}
              onSelect={select}
            />
          )}
          {view === 'graph' && !wide && (
            <div className="callout callout-info graph-narrow">
              <p>{t('roadmap.graph.narrow')}</p>
              <button type="button" className="button-secondary" onClick={() => setView('trail')}>
                {t('roadmap.graph.seeTrail')}
              </button>
            </div>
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
