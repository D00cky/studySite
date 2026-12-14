import type { Roadmap, TopicProgress } from '../../api/types'
import { StageTitle } from '../../components/TopicTitle'
import { useT } from '../../i18n'

/** Painel "status" do núcleo: tópicos demonstrados em revisão sobre o total, por etapa. */
export function StageProgress({ roadmap, progress }: { roadmap: Roadmap; progress: Record<string, TopicProgress> }) {
  const t = useT()
  const stages = roadmap.stages.filter((s) => s.kind === 'core').sort((a, b) => a.order - b.order)
  return (
    <section className="panel stage-progress-panel" aria-labelledby="stage-progress-title">
      <div>
        <h2 id="stage-progress-title">{t('progress.stages.title')}</h2>
        <ol className="stage-progress">
          {stages.map((stage) => {
            const topics = roadmap.topics.filter((topic) => topic.stage === stage.id)
            const done = topics.filter((topic) => progress[topic.id]?.status === 'demonstrated').length
            const started = topics.filter((topic) => progress[topic.id] && progress[topic.id].status !== 'not_started').length
            // Iniciados ainda sem demonstração: a barra clara tem pouco contraste, então vai em texto.
            const inProgress = started - done
            return (
              <li key={stage.id}>
                <span className="stage-progress-name">
                  <span className="stage-progress-title">
                    {stage.order}. <StageTitle stage={stage} />
                  </span>
                  {inProgress > 0 && (
                    <span className="stage-progress-started">{t('progress.stages.started', { count: inProgress })}</span>
                  )}
                </span>
                <div
                  className="meter"
                  role="progressbar"
                  aria-label={t('progress.stages.meterLabel', { title: stage.title })}
                  aria-valuemin={0}
                  aria-valuemax={topics.length}
                  aria-valuenow={done}
                  aria-valuetext={t('progress.stages.meterText', { done, total: topics.length, count: inProgress })}
                >
                  <svg viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                    <rect className="meter-started" width={pct(started, topics.length)} height="1" />
                    <rect className="meter-done" width={pct(done, topics.length)} height="1" />
                  </svg>
                </div>
                <span className="stage-progress-count">
                  {done}/{topics.length}
                </span>
              </li>
            )
          })}
        </ol>
        <p className="hint">{t('progress.stages.hint')}</p>
      </div>
    </section>
  )
}

function pct(n: number, total: number) {
  return total === 0 ? 0 : Math.round((n / total) * 100)
}
