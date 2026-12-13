import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useContinue, useMe, useMyProgress } from '../../api/queries'
import type { ContinueView, NextAction, Roadmap, TopicProgress } from '../../api/types'
import { InlineMarkdown, Markdown } from '../../components/Markdown'
import { ErrorMessage, Loading } from '../../components/Status'
import { StageTitle, TopicTitle } from '../../components/TopicTitle'
import { useT, type TFunction } from '../../i18n'
import { useDates } from '../../lib/format'
import { useTopicTitles } from '../../lib/useTopicTitles'
import { Built, StudyTime } from '../progress/sections'
import { ReviewStatusTag, VerdictTag } from '../review/ReviewTag'
import { useProgressData } from '../progress/useProgressData'
import { RecentProgress } from './RecentProgress'
import { StudyGaps } from './StudyGaps'
import { StudySessionPanel } from './StudySessionPanel'
import { positionTopicOf } from './derive'
import { WhereAmI } from './WhereAmI'

/** Verbo para abrir um tópico: depende de já ter começado; sem o progresso carregado, neutro. */
function topicVerbKey(topicId: string, progress: Record<string, TopicProgress> | undefined) {
  if (!progress) return 'home.next.goTo'
  const status = progress[topicId]?.status ?? 'not_started'
  return status === 'not_started' ? 'home.next.start' : 'home.next.continue'
}

/**
 * Destino e verbo da próxima ação, conforme o tipo vindo de /api/me/continue.
 * Sem destino (nota de retomada sem tópico), a própria nota é a ação e não há botão.
 */
function nextActionTarget(
  action: NextAction,
  progress: Record<string, TopicProgress> | undefined,
  t: TFunction,
): { to: string; label: ReactNode } | null {
  const { kind, topicId, refId } = action
  if (kind === 'respond_feedback') {
    return refId
      ? { to: `/revisoes/${refId}`, label: t('home.next.respondFeedback') }
      : { to: '/time', label: t('home.next.seeReviewRequests') }
  }
  // A nota de retomada fala do trabalho em andamento: abre direto na área de trabalho.
  if (kind === 'restart_note')
    return topicId ? { to: `/topicos/${topicId}#trabalho`, label: t.rich('home.next.resume', { topic: <TopicTitle id={topicId} /> }) } : null
  if (!topicId) return { to: '/roadmap', label: t('home.next.pickInRoadmap') }
  if (kind === 'continue_attempt') return { to: `/topicos/${topicId}#trabalho`, label: t('home.next.continueAttempt') }
  // O título entra como elemento: leva lang="pt-BR" quando caiu no fallback.
  return { to: `/topicos/${topicId}`, label: t.rich(topicVerbKey(topicId, progress), { topic: <TopicTitle id={topicId} /> }) }
}

/** "Etapa 3 · C e compilação" (ou "Ramo · ...") do tópico da próxima ação, para dar contexto. */
function stageContext(roadmap: Roadmap | undefined, topicId: string | undefined, t: TFunction) {
  const stage = roadmap?.stages.find((s) => s.id === roadmap.topics.find((x) => x.id === topicId)?.stage)
  if (!stage) return undefined
  return stage.kind === 'core'
    ? t.rich('home.next.stageContext', { order: stage.order, stage: <StageTitle stage={stage} /> })
    : t.rich('home.next.branchContext', { stage: <StageTitle stage={stage} /> })
}

export function HomePage() {
  const t = useT()
  const fmt = useDates()
  const { data, error, isPending } = useContinue()
  const { data: me } = useMe()
  const { data: progress } = useMyProgress()
  const { metrics: metricsQuery, roadmap, evidence, demonstrated } = useProgressData()
  const metrics = metricsQuery.data
  const topicTitle = useTopicTitles()
  const target = data && nextActionTarget(data.nextAction, progress, t)
  // "Onde você está" segue o roadmap; a próxima ação pode ser sobre um tópico antigo (feedback).
  const positionTopic = positionTopicOf(data)
  const context = data && stageContext(roadmap, data.nextAction.topicId, t)
  const note = data?.restartPoint?.restartNote

  return (
    <>
      <header className="page-hero">
        {me && <p className="eyebrow">{t('home.hello', { name: me.displayName })}</p>}
        <h1>{t('home.title')}</h1>
      </header>
      {isPending && <Loading count={4} />}
      <ErrorMessage error={error} />
      {data && (
        // Ordem do DOM = ordem em tela estreita: ação, onde estou, pendências, sessão, o que
        // avançou, o que falta e o resto. Em tela larga, home.css posiciona em 12 colunas:
        // ação e "onde estou" à esquerda, pendências e sessão numa coluna lateral (.home-side).
        <div className="home-grid">
          <section className="panel home-next" aria-labelledby="next-action-title">
            <h2 id="next-action-title" className="home-label">
              {t('home.next.title')}
            </h2>
            {context && <p className="next-context">{context}</p>}
            <p className="next-title">
              <mark>
                <InlineMarkdown text={data.nextAction.text} />
              </mark>
            </p>
            {note && (
              <blockquote className="restart-note">
                <span className="note-label">
                  {data.restartPoint?.startedAt
                    ? t('home.next.restartNoteDated', { date: fmt.date(data.restartPoint.startedAt) })
                    : t('home.next.restartNote')}
                </span>
                <Markdown text={note} />
              </blockquote>
            )}
            {target && (
              <div className="next-actions">
                <Link to={target.to} className="button">
                  {target.label}
                </Link>
              </div>
            )}
          </section>

          <WhereAmI roadmap={roadmap} progress={progress} topicId={positionTopic} actionTopicId={data.nextAction.topicId} />

          <div className="home-side">
            <Pending data={data} />
            <div className="home-session" id="sessao">
              <StudySessionPanel topicId={data.nextAction.topicId} />
            </div>
          </div>
          <RecentProgress topicTitle={topicTitle} emptyAction={target ?? undefined} />
          <StudyGaps roadmap={roadmap} progress={progress} topicId={positionTopic} />

          <div className="home-rest">
            <RecentFeedback data={data} />
            {metrics && <StudyTime metrics={metrics} />}
            <Built
              evidence={evidence}
              demonstrated={demonstrated}
              topicTitle={topicTitle}
              limit={4}
              lastDemonstrated={data.lastDemonstrated}
            />
          </div>
        </div>
      )}
    </>
  )
}

/** Só o que exige ação sua: feedback para responder e revisões a dar. */
function Pending({ data }: { data: ContinueView }) {
  const t = useT()
  const count = data.changesRequested.length + (data.reviewsToGive > 0 ? 1 : 0)
  return (
    <section className="panel home-pending" aria-labelledby="pending-title">
      <h2>
        <span id="pending-title">{t('home.pending.title')}</span>
        {count > 0 && (
          <span className="pending-count">
            {count}
            <span className="visually-hidden"> {t('home.pending.items', { count })}</span>
          </span>
        )}
      </h2>
      {count === 0 && <p className="muted">{t('home.pending.none')}</p>}
      {data.changesRequested.length > 0 && (
        <>
          <h3 id="changes-title" className="home-sub">
            {t('home.pending.changesTitle')}
          </h3>
          <ul className="rows" aria-labelledby="changes-title">
            {data.changesRequested.map((c) => (
              <li key={c.reviewRequestId}>
                <ReviewStatusTag status="changes_requested" perspective="requester" />
                <span>
                  <Link to={`/revisoes/${c.reviewRequestId}`}>{c.evidenceTitle}</Link>
                  {c.topicId && <span className="miss">{t.rich('home.pending.replyToReopen', { topic: <TopicTitle id={c.topicId} /> })}</span>}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {data.reviewsToGive > 0 && (
        <p className="pending-reviews">
          <Link to="/time">
            {t('home.pending.reviewsWaiting', { count: data.reviewsToGive })}
          </Link>
        </p>
      )}
    </section>
  )
}

function RecentFeedback({ data }: { data: ContinueView }) {
  const t = useT()
  if (data.recentFeedback.length === 0) return null
  return (
    <section className="panel" aria-labelledby="feedback-title">
      <h2 id="feedback-title">{t('home.feedback.title')}</h2>
      <ul className="rows">
        {data.recentFeedback.map((f) => (
          <li key={f.id} className="feedback-row">
            <p className="feedback-author">
              <strong>{f.authorName}</strong> <VerdictTag verdict={f.verdict} />
            </p>
            <Markdown text={f.body} />
          </li>
        ))}
      </ul>
    </section>
  )
}
