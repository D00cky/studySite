import type { Area, Stage, TopicProgress, TopicSummary } from '../../api/types'
import { TeamTag } from '../../components/TeamTag'
import { useT } from '../../i18n'
import { PROGRESS_TONE } from '../../lib/format'
import { useNodeLabel } from './nodeLabel'
import { NextMarker, TopicStatus } from './status'
import { stageTitle } from '../../lib/stageTitle'
import { contentLang } from '../../lib/translation'
import { StageTitle } from '../../components/TopicTitle'

interface Props {
  areas: Area[]
  stages: Stage[]
  topics: TopicSummary[]
  progress: Record<string, TopicProgress>
  nextTopicId?: string
  selectedId: string | null
  onSelect: (topicId: string, trigger: HTMLElement) => void
}

/**
 * Trilha no estilo roadmap.sh: uma espinha vertical, cada etapa num nó de destaque e
 * os tópicos em nós menores dos dois lados. É HTML semântico (listas e botões), então
 * funciona com teclado e leitor de tela; no celular vira uma coluna.
 */
export function RoadmapTrail({ areas, stages, topics, progress, nextTopicId, selectedId, onSelect }: Props) {
  const t = useT()
  const areaTitle = (id: string) => areas.find((a) => a.id === id)?.title ?? id
  const core = stages.filter((s) => s.kind === 'core' && topics.some((topic) => topic.stage === s.id))
  const branches = stages.filter((s) => s.kind === 'branch' && topics.some((topic) => topic.stage === s.id))

  return (
    <div className="trail-wrap">
      <ol className="trail" aria-label={t('roadmap.trail.label')}>
        {core.map((stage) => (
          <StageNode
            key={stage.id}
            stage={stage}
            areaTitle={areaTitle(stage.area)}
            topics={topics}
            progress={progress}
            nextTopicId={nextTopicId}
            selectedId={selectedId}
            onSelect={onSelect}
          />
        ))}
      </ol>
      {branches.length > 0 && (
        <>
          <h2 className="trail-branches-title">{t('roadmap.groups.branch')}</h2>
          <ul className="trail trail-branches" aria-label={t('roadmap.groups.branch')}>
            {branches.map((stage) => (
              <StageNode
                key={stage.id}
                stage={stage}
                areaTitle={areaTitle(stage.area)}
                topics={topics}
                progress={progress}
                nextTopicId={nextTopicId}
                selectedId={selectedId}
                onSelect={onSelect}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function StageNode({
  stage,
  areaTitle,
  topics,
  progress,
  nextTopicId,
  selectedId,
  onSelect,
}: { stage: Stage; areaTitle: string } & Omit<Props, 'stages' | 'areas'>) {
  const t = useT()
  const nodeLabel = useNodeLabel()
  const inStage = topics.filter((topic) => topic.stage === stage.id)
  const demonstrated = inStage.filter((topic) => progress[topic.id]?.status === 'demonstrated').length
  const half = Math.ceil(inStage.length / 2)
  const sides = [inStage.slice(0, half), inStage.slice(half)]

  return (
    <li className={`trail-stage ${stage.kind}`}>
      <div className="trail-stage-node">
        {stage.kind === 'core' && (
          <span className="trail-stage-num" aria-hidden="true">
            {stage.order}
          </span>
        )}
        <div>
          <h3>
            {stage.kind === 'core' && (
              <span className="visually-hidden">{t('roadmap.trail.stageNumber', { order: stage.order })}</span>
            )}
            <StageTitle stage={stage} text={stageTitle} />
          </h3>
          {/* Área da etapa e, nos ramos de cyber, o time (Red e Blue são ramos irmãos, sem ligação). */}
          <p className="trail-stage-area">
            <span>{areaTitle}</span>
            {stage.team && <TeamTag team={stage.team} />}
          </p>
          <p className="trail-stage-meta">
            {t('roadmap.demonstratedOf', { demonstrated, total: inStage.length })}
            {stage.status === 'planned' && t('roadmap.trail.overview')}
          </p>
        </div>
      </div>
      <div className="trail-topics">
        {sides.map((side, i) => (
          <ul key={i} className={`trail-side ${i === 0 ? 'left' : 'right'}`}>
            {side.map((topic) => {
              const status = progress[topic.id]?.status ?? 'not_started'
              const isNext = topic.id === nextTopicId
              const classes = [
                'trail-topic',
                PROGRESS_TONE[status],
                topic.status === 'planned' ? 'planned' : '',
                isNext ? 'is-next' : '',
                selectedId === topic.id ? 'selected' : '',
              ]
              return (
                <li key={topic.id}>
                  <button
                    type="button"
                    className={classes.filter(Boolean).join(' ')}
                    aria-label={nodeLabel(topic, status, isNext)}
                    aria-haspopup="dialog"
                    onClick={(e) => onSelect(topic.id, e.currentTarget)}
                  >
                    <span className="trail-topic-title" lang={contentLang(topic.translation)('title')}>
                      {topic.title}
                    </span>
                    <span className="trail-topic-meta">
                      {isNext && <NextMarker />}
                      <TopicStatus status={status} />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ))}
      </div>
    </li>
  )
}
