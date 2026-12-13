import { Link } from 'react-router'
import type { Area, Stage, TopicProgress, TopicSummary } from '../../api/types'
import { ProgressTag } from '../../components/ProgressTag'
import { TeamTag } from '../../components/TeamTag'
import { useT } from '../../i18n'
import { StageTitle } from '../../components/TopicTitle'
import { stageTitle } from '../../lib/stageTitle'
import { contentLang } from '../../lib/translation'
import { NextMarker } from './status'

interface Props {
  /** Áreas na ordem de exibição (content/areas.yaml). */
  areas: Area[]
  stages: Stage[]
  topics: TopicSummary[]
  progress: Record<string, TopicProgress>
  nextTopicId?: string
  /** Etapa onde a pessoa está: abre por padrão e leva "Você está aqui". */
  currentStageId?: string
  /** Busca ou filtro ativo: abre todas as etapas, para o resultado não ficar escondido. */
  expandAll: boolean
  /** Abre o painel de detalhes do tópico (o mesmo da Trilha). */
  onSelect: (topicId: string, trigger: HTMLElement) => void
}

type ItemProps = Omit<Props, 'areas' | 'stages'> & { stage: Stage }

/**
 * Visão primária do roadmap, agrupada por área (Ciência da Computação, Engenharia de Software,
 * Cybersecurity). Em cada área, primeiro as etapas do tronco comum (numeradas) e depois os ramos.
 * Red Team e Blue Team são ramos irmãos e independentes: nenhum aponta para o outro.
 * Cada etapa é um <details> recolhido (a atual aberta), com "X/Y demonstrados" em texto.
 */
export function RoadmapList({ areas, stages, topics, ...rest }: Props) {
  const t = useT()
  const withTopics = stages.filter((s) => topics.some((topic) => topic.stage === s.id))

  return (
    <>
      {areas.map((area) => {
        const inArea = withTopics.filter((s) => s.area === area.id)
        if (inArea.length === 0) return null
        const core = inArea.filter((s) => s.kind === 'core')
        const branches = inArea.filter((s) => s.kind === 'branch')
        const id = `area-${area.id}`
        return (
          <section key={area.id} className="area-group" aria-labelledby={id}>
            <header className="area-head">
              <h2 id={id}>{area.title}</h2>
              <p className="muted area-description">{area.description}</p>
            </header>
            {core.length > 0 && (
              <>
                <p id={`${id}-core`} className="stage-group-label">
                  {t('roadmap.groups.core')}
                </p>
                <ol className="stage-list" aria-labelledby={`${id}-core`}>
                  {core.map((stage) => (
                    <StageItem key={stage.id} stage={stage} topics={topics} {...rest} />
                  ))}
                </ol>
              </>
            )}
            {branches.length > 0 && (
              <>
                <p id={`${id}-branches`} className="stage-group-label">
                  {t('roadmap.groups.branch')}
                </p>
                <ul className="stage-list" aria-labelledby={`${id}-branches`}>
                  {branches.map((stage) => (
                    <StageItem key={stage.id} stage={stage} topics={topics} {...rest} />
                  ))}
                </ul>
              </>
            )}
          </section>
        )
      })}
    </>
  )
}

function StageItem({ stage, topics, progress, nextTopicId, currentStageId, expandAll, onSelect }: ItemProps) {
  const t = useT()
  const inStage = topics.filter((topic) => topic.stage === stage.id)
  const demonstrated = inStage.filter((topic) => progress[topic.id]?.status === 'demonstrated').length
  const isCurrent = stage.id === currentStageId
  return (
    <li>
      <details className={`stage-item${isCurrent ? ' is-current' : ''}`} open={expandAll || isCurrent}>
        <summary>
          <span className="stage-header">
            <h3>
              {stage.kind === 'core' ? (
                <>
                  {stage.order}. <StageTitle stage={stage} />
                </>
              ) : (
                <StageTitle stage={stage} text={stageTitle} />
              )}
            </h3>
            {isCurrent && <span className="here-marker">{t('roadmap.youAreHere')}</span>}
            {/* Sem tag [Ramo]: os ramos já estão no grupo "Ramos opcionais". */}
            {stage.team && <TeamTag team={stage.team} />}
            {stage.status === 'planned' && <span className="tag">{t('roadmap.overview')}</span>}
          </span>
          <span className="stage-count">
            {/* A barra só reforça o número ao lado. */}
            <progress className="stage-meter" max={inStage.length} value={demonstrated} aria-hidden="true" />
            {t('roadmap.demonstratedOf', { demonstrated, total: inStage.length })}
          </span>
        </summary>
        <p className="muted small stage-summary" lang={contentLang(stage.translation)('summary')}>
          {stage.summary}
        </p>
        <ul className="topic-list">
          {inStage.map((topic) => {
            // Título e objetivo que caíram no pt-BR (tradução missing ou fallback) levam lang.
            const langOf = contentLang(topic.translation)
            return (
            <li key={topic.id}>
              <Link to={`/topicos/${topic.id}`} lang={langOf('title')}>
                {topic.title}
              </Link>
              <span className="row">
                {topic.id === nextTopicId && <NextMarker />}
                {topic.status === 'planned' && <span className="tag">{t('roadmap.plannedLesson')}</span>}
                {progress[topic.id] && progress[topic.id]!.status !== 'not_started' && (
                  <ProgressTag status={progress[topic.id]!.status} />
                )}
                <button
                  type="button"
                  className="button-quiet topic-details"
                  aria-haspopup="dialog"
                  onClick={(e) => onSelect(topic.id, e.currentTarget)}
                >
                  {t('roadmap.details')}{' '}
                  <span className="visually-hidden">
                    {t.rich('roadmap.detailsOf', { topic: <span lang={langOf('title')}>{topic.title}</span> })}
                  </span>
                </button>
              </span>
              <p className="objective" lang={langOf('objective')}>
                {topic.objective}
              </p>
            </li>
            )
          })}
        </ul>
      </details>
    </li>
  )
}
