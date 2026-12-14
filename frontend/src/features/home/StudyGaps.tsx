import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useStudyGaps } from '../../api/queries'
import type { Roadmap, StudyGap, TopicProgress } from '../../api/types'
import { ProgressTag } from '../../components/ProgressTag'
import { ErrorMessage, Loading } from '../../components/Status'
import { StageTitle, TopicTitle } from '../../components/TopicTitle'
import { useLocale, useT, type TFunction } from '../../i18n'
import { contentLang } from '../../lib/translation'
import { curriculumPosition } from './derive'

/** Ação, destino e explicação de cada lacuna do ciclo. */
function gapAction(gap: StudyGap, t: TFunction): { to: string; label: ReactNode; why?: string } {
  // O título entra como elemento: leva lang="pt-BR" quando caiu no fallback.
  const topic = <TopicTitle id={gap.topicId ?? ''} />
  switch (gap.kind) {
    case 'attempt_without_evidence':
      return {
        to: gap.topicId ? `/topicos/${gap.topicId}#trabalho` : '/registro',
        label: gap.topicId ? t.rich('home.gaps.recordEvidence', { topic }) : t('home.gaps.recordEvidenceAttempt'),
        why: t('home.gaps.whyAttempt'),
      }
    case 'evidence_without_review':
      return {
        // O pedido de revisão sai do painel de evidência, na área de trabalho do tópico.
        to: gap.topicId ? `/topicos/${gap.topicId}#trabalho` : '/registro',
        label: gap.topicId ? t.rich('home.gaps.requestReview', { topic }) : t('home.gaps.requestReviewProject'),
        why: t('home.gaps.whyEvidence'),
      }
    case 'no_self_assessment':
      // A explicação aparece uma vez, no subtítulo do grupo (home.gaps.selfWhy).
      return { to: `/topicos/${gap.topicId}`, label: t.rich('home.gaps.selfAssess', { topic }) }
  }
}

/** "O que falta": lacunas do ciclo nos tópicos abertos e o que resta na etapa atual. */
export function StudyGaps({
  roadmap,
  progress,
  topicId,
}: {
  roadmap?: Roadmap
  progress?: Record<string, TopicProgress>
  topicId?: string
}) {
  const t = useT()
  const { locale } = useLocale()
  const { data: gaps, error, isPending } = useStudyGaps()
  const pos = progress ? curriculumPosition(roadmap, progress, topicId, locale) : undefined
  const status = (id?: string) => (id && progress ? (progress[id]?.status ?? 'not_started') : undefined)
  const opened = progress ? Object.values(progress).some((p) => p.status !== 'not_started') : undefined
  const cycle = gaps?.filter((g) => g.kind !== 'no_self_assessment') ?? []
  const selfAssessment = gaps?.filter((g) => g.kind === 'no_self_assessment') ?? []

  return (
    <section className="panel home-gap" aria-labelledby="gap-title">
      <h2>
        <span id="gap-title">{t('home.gaps.title')}</span> <span className="heading-meta">{t('home.gaps.meta')}</span>
      </h2>
      {isPending && <Loading count={2} />}
      <ErrorMessage error={error} />
      {gaps && gaps.length === 0 && opened === false && <p className="muted">{t('home.gaps.noneOpened')}</p>}
      {gaps && gaps.length === 0 && opened && <p className="muted">{t('home.gaps.noGaps')}</p>}
      {cycle.length > 0 && (
        <ul className="rows">
          {cycle.map((gap) => {
            const action = gapAction(gap, t)
            const s = status(gap.topicId)
            return (
              <li key={`${gap.kind}-${gap.refId ?? gap.topicId}`}>
                {s && <ProgressTag status={s} />}
                <span>
                  <Link to={action.to}>{action.label}</Link>
                  {action.why && <span className="miss">{action.why}</span>}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {selfAssessment.length > 0 && (
        <>
          <h3 id="gap-self-title" className="home-sub">
            {t('home.gaps.selfTitle')}
          </h3>
          <p className="miss gap-self-why">{t('home.gaps.selfWhy')}</p>
          <ul className="rows tight" aria-labelledby="gap-self-title">
            {selfAssessment.map((gap) => {
              const action = gapAction(gap, t)
              const s = status(gap.topicId)
              return (
                <li key={`${gap.kind}-${gap.topicId}`}>
                  {s && <ProgressTag status={s} />}
                  <span>
                    <Link to={action.to}>{action.label}</Link>
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}
      {pos && pos.remaining.length > 0 && (
        <>
          <h3 id="gap-stage-title" className="home-sub">
            {pos.kind === 'core'
              ? t.rich('home.gaps.stillInStage', { index: pos.index ?? 0, stage: <StageTitle stage={pos.stage} /> })
              : t.rich('home.gaps.stillInBranch', { stage: <StageTitle stage={pos.stage} /> })}
          </h3>
          <ul className="rows tight" aria-labelledby="gap-stage-title">
            {pos.remaining.map((topic) => (
              <li key={topic.id}>
                <ProgressTag status={status(topic.id) ?? 'not_started'} />
                <span>
                  <Link to={`/topicos/${topic.id}`} lang={contentLang(topic.translation)('title')}>
                    {topic.title}
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {pos && pos.remaining.length === 0 && pos.total > 0 && (
        <p className="muted">{t('home.gaps.allDone')}</p>
      )}
      <p className="hint">{t('home.gaps.prereqHint')}</p>
    </section>
  )
}
