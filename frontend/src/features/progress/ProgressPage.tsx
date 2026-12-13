import { ErrorMessage, Loading } from '../../components/Status'
import { useT } from '../../i18n'
import { positionTopicOf } from '../home/derive'
import { Built, Journey, Pattern, StudyTime, TopicTime } from './sections'
import { StageProgress } from './StageProgress'
import { StudyCalendar } from './StudyCalendar'
import { useProgressData } from './useProgressData'

/** Página "Meu progresso": a versão detalhada do que a home resume. Sem sequências. */
export function ProgressPage() {
  const t = useT()
  const { metrics, roadmap, progress, next, evidence, topicTitle, demonstrated, started, firstDate } = useProgressData()
  if (metrics.isPending) return <Loading count={6} />
  if (metrics.error) return <ErrorMessage error={metrics.error} />
  const m = metrics.data
  return (
    <>
      <header className="page-hero prose">
        <h1>{t('progress.title')}</h1>
        <p>{t('progress.intro')}</p>
      </header>
      <div className="progress-grid">
        <Journey
          roadmap={roadmap}
          progress={progress}
          positionTopic={positionTopicOf(next)}
          nextTopic={next?.nextAction.topicId ?? next?.suggestedTopic?.topicId}
          nextText={next?.nextAction.text}
          firstDate={firstDate}
          demonstrated={demonstrated.length}
          started={started}
        />
        {roadmap && <StageProgress roadmap={roadmap} progress={progress} />}
        <StudyTime metrics={m} />
        <StudyCalendar />
        {m.focusBlocks > 0 && <Pattern metrics={m} />}
        <TopicTime metrics={m} topicTitle={topicTitle} />
        <Built evidence={evidence} demonstrated={demonstrated} topicTitle={topicTitle} />
      </div>
    </>
  )
}
