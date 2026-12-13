import { Link } from 'react-router'
import type { Evidence, Metrics, Roadmap, TopicProgress } from '../../api/types'
import { InlineMarkdown } from '../../components/Markdown'
import { EmptyState } from '../../components/Status'
import { StageTitle, TopicTitle } from '../../components/TopicTitle'
import { useFormat, useLocale, useT } from '../../i18n'
import { useDates } from '../../lib/format'
import { contentLang } from '../../lib/translation'
import type { TopicTitles } from '../../lib/useTopicTitles'
import { actionStageNote, curriculumPosition, stageOfTopic } from '../home/derive'

const argmax = (xs: number[]) => xs.reduce((best, x, i) => (x > xs[best]! ? i : best), 0)
/** "2026-10-12" como meia-noite UTC: formatado em UTC, o dia não se desloca pelo fuso. */
const utcDay = (isoDate: string) => Date.UTC(Number(isoDate.slice(0, 4)), Number(isoDate.slice(5, 7)) - 1, Number(isoDate.slice(8, 10)))
/** byWeekday começa na segunda: 2024-01-01 foi uma segunda-feira. */
const MONDAY = Date.UTC(2024, 0, 1)

type TopicTitleOf = TopicTitles

export function Journey({
  roadmap,
  progress,
  positionTopic,
  nextTopic,
  nextText,
  firstDate,
  demonstrated,
  started,
}: {
  roadmap?: Roadmap
  progress: Record<string, TopicProgress>
  /** Tópico que define a etapa atual: o mesmo da home (sugerido pelo roadmap ou o da ação). */
  positionTopic?: string
  /** Tópico da próxima ação; se for de outra etapa, a mesma frase da home explica. */
  nextTopic?: string
  nextText?: string
  firstDate?: string
  demonstrated: number
  started: number
}) {
  const t = useT()
  const { locale } = useLocale()
  const { date: formatDate } = useDates()
  // A mesma posição de "Onde você está" na home: "onde estou" tem uma resposta só.
  const pos = curriculumPosition(roadmap, progress, positionTopic, locale)
  const note = pos && actionStageNote(pos, stageOfTopic(roadmap, nextTopic), locale)
  const core = roadmap?.stages.filter((s) => s.kind === 'core').sort((a, b) => a.order - b.order) ?? []
  const topics = roadmap?.topics ?? []
  // "E depois?": o tópico seguinte na ordem do roadmap.
  const index = topics.findIndex((topic) => topic.id === nextTopic)
  const after = index >= 0 ? topics[index + 1] : undefined
  return (
    <section className="panel journey" aria-labelledby="journey-title">
      <div>
        <h2 id="journey-title">{t('progress.journey.title')}</h2>
        <ol className="journey-steps">
          <li>
            <span className="journey-label">{t('progress.journey.pointA')}</span>
            <span>
              {firstDate ? t('progress.journey.startedOn', { date: formatDate(firstDate) }) : t('progress.journey.startsToday')}
            </span>
          </li>
          <li>
            <span className="journey-label">{t('progress.journey.now')}</span>
            <span>
              <span>
                {pos
                  ? pos.kind === 'core'
                    ? t.rich('progress.journey.coreStage', { index: pos.index ?? '…', total: pos.coreTotal, title: <StageTitle stage={pos.stage} /> })
                    : t.rich('progress.journey.branchStage', {
                        kind: pos.kindLabel,
                        title: <StageTitle stage={pos.stage} text={(s) => s.title.replace(/^(Ramo|Branch):\s*/, '')} />,
                      })
                  : t('progress.journey.loading')}{' '}
                {t('progress.journey.counts', {
                  demonstrated: t('progress.journey.demonstrated', { count: demonstrated }),
                  started: t('progress.journey.started', { count: started }),
                  total: topics.length,
                })}
              </span>
              {note && <span className="journey-note">{note}</span>}
            </span>
          </li>
          <li>
            <span className="journey-label">{t('progress.journey.next')}</span>
            {nextTopic ? (
              <span>
                {nextText && (
                  <>
                    <InlineMarkdown text={nextText} />{' '}
                  </>
                )}
                <Link to={`/topicos/${nextTopic}`}>{t.rich('progress.journey.open', { title: <TopicTitle id={nextTopic} /> })}</Link>
              </span>
            ) : (
              <Link to="/roadmap">{t('progress.journey.pickTopic')}</Link>
            )}
          </li>
          {after && (
            <li>
              <span className="journey-label">{t('progress.journey.after')}</span>
              <Link to={`/topicos/${after.id}`} lang={contentLang(after.translation)('title')}>
                {after.title}
              </Link>
            </li>
          )}
          <li>
            <span className="journey-label">{t('progress.journey.pointB')}</span>
            <span>{t.rich('progress.journey.goal', { index: core.length, title: core.at(-1) ? <StageTitle stage={core.at(-1)} /> : '…' })}</span>
          </li>
        </ol>
      </div>
    </section>
  )
}

/** Barra vertical da semana em SVG: a altura é atributo, não estilo inline. */
function WeekBar({ percent }: { percent: number }) {
  return (
    <svg className="week-bar" viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <rect x="0" y={100 - percent} width="10" height={percent} />
    </svg>
  )
}

/** 0 = nada; 1..4 = quartos do máximo (mesma escala do calendário). */
const intensity = (v: number, max: number) => (v <= 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4)))

export function StudyTime({ metrics }: { metrics: Metrics }) {
  const t = useT()
  const f = useFormat()
  const { minutes: formatMinutes } = useDates()
  const dayMonth = (isoDate: string) => f.date(utcDay(isoDate), { day: '2-digit', month: '2-digit', timeZone: 'UTC' })
  const maxWeek = Math.max(1, ...metrics.weeks.map((w) => w.minutes))
  return (
    <section className="panel" aria-labelledby="time-title">
      <h2 id="time-title">{t('progress.time.title')}</h2>
      {metrics.focusBlocks === 0 ? (
        <EmptyState title={t('progress.time.emptyTitle')}>{t('progress.time.emptyBody')}</EmptyState>
      ) : (
        <>
          <div className="stat-row">
            <div className="stat">
              <strong>{formatMinutes(metrics.thisWeekMinutes)}</strong>
              <span>{t('progress.time.thisWeek')}</span>
            </div>
            <div className="stat">
              <strong>{formatMinutes(metrics.totalMinutes)}</strong>
              <span>{t('progress.time.total', { count: metrics.focusBlocks })}</span>
            </div>
          </div>
          <ol className="week-bars" aria-label={t('progress.time.weeksLabel')}>
            {metrics.weeks.map((w, i) => (
              <li key={w.weekStart}>
                <WeekBar percent={w.minutes > 0 ? Math.max(2, Math.round((w.minutes / maxWeek) * 100)) : 0} />
                <span className="visually-hidden">
                  {t('progress.time.weekOf', { date: dayMonth(w.weekStart), minutes: formatMinutes(w.minutes) })}
                </span>
                <span className="week-label" aria-hidden="true">
                  {dayMonth(w.weekStart)}
                </span>
                {/* A última é a semana atual: a cor de destaque só reforça o rótulo em texto. */}
                {i === metrics.weeks.length - 1 && <span className="week-now">{t('progress.time.currentWeek')}</span>}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}

export function Pattern({ metrics }: { metrics: Metrics }) {
  const t = useT()
  const f = useFormat()
  const { minutes: formatMinutes } = useDates()
  const hour = argmax(metrics.byHour)
  const weekday = f.date(MONDAY + argmax(metrics.byWeekday) * 86_400_000, { weekday: 'long', timeZone: 'UTC' })
  return (
    <section className="panel" aria-labelledby="pattern-title">
      <h2 id="pattern-title">{t('progress.pattern.title')}</h2>
      <dl className="kv">
        <dt>{t('progress.pattern.typicalBlock')}</dt>
        <dd>{formatMinutes(metrics.medianBlockMinutes)}</dd>
        <dt>{t('progress.pattern.peak')}</dt>
        <dd>{t('progress.pattern.peakHour', { hour: String(hour) })}</dd>
        <dt>{t('progress.pattern.busiestDay')}</dt>
        <dd>{weekday}</dd>
      </dl>
      <div className="hour-strip" aria-hidden="true">
        {metrics.byHour.map((v, h) => (
          <span key={h} data-level={intensity(v, Math.max(1, ...metrics.byHour))} title={t('progress.pattern.hour', { hour: String(h) })} />
        ))}
      </div>
      <p className="hint">{t('progress.pattern.hint')}</p>
    </section>
  )
}

export function TopicTime({ metrics, topicTitle }: { metrics: Metrics; topicTitle: TopicTitleOf }) {
  const t = useT()
  const { minutes: formatMinutes } = useDates()
  if (metrics.topics.length === 0) return null
  const maxTopic = Math.max(1, ...metrics.topics.map((topic) => topic.minutes))
  return (
    <section className="panel" aria-labelledby="topic-time-title">
      <h2 id="topic-time-title">{t('progress.topicTime.title')}</h2>
      <ul className="topic-time">
        {metrics.topics.map((topic) => (
          <li key={topic.topicId}>
            <Link to={`/topicos/${topic.topicId}`} lang={topicTitle.lang(topic.topicId)}>
              {topicTitle(topic.topicId)}
            </Link>
            <svg className="topic-time-bar" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <rect width={Math.round((topic.minutes / maxTopic) * 100)} height="6" />
            </svg>
            <span className="topic-time-value">{formatMinutes(topic.minutes)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Built({
  evidence,
  demonstrated,
  topicTitle,
  limit,
  lastDemonstrated,
}: {
  evidence: Evidence[]
  demonstrated: string[]
  topicTitle: TopicTitleOf
  /** Na home, só os mais recentes; a página de progresso mostra tudo. */
  limit?: number
  /** Na home: a habilidade demonstrada mais recente, com a data da aprovação. */
  lastDemonstrated?: { topicId: string; acceptedAt: string }
}) {
  const t = useT()
  const { date: formatDate } = useDates()
  const built = evidence.filter((e) => e.kind !== 'text' || e.url)
  const shown = limit ? built.slice(0, limit) : built
  return (
    <section className="panel" aria-labelledby="built-title">
      <h2 id="built-title">{t('progress.built.title')}</h2>
      {built.length === 0 && demonstrated.length === 0 ? (
        <EmptyState title={t('progress.built.emptyTitle')} action={{ to: '/projetos', label: t('progress.built.emptyAction') }}>
          {t('progress.built.emptyBody')}
        </EmptyState>
      ) : (
        <>
          {shown.length > 0 && (
            <ul className="list-plain">
              {shown.map((e) => (
                <li key={e.id}>
                  {e.url ? (
                    <a href={e.url} target="_blank" rel="noopener noreferrer">
                      {e.title}
                    </a>
                  ) : (
                    <strong>{e.title}</strong>
                  )}
                  <span className="muted small">
                    {' '}
                    · {e.topicId ? <TopicTitle id={e.topicId} /> : t('progress.built.project')} · {formatDate(e.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {limit && built.length > limit && <p className="muted small">{t('progress.built.more', { count: built.length - limit })}</p>}
          {demonstrated.length > 0 && (
            <>
              <h3>{t('progress.built.demonstrated')}</h3>
              <ul className="chip-list">
                {demonstrated.map((id) => (
                  <li key={id}>
                    <Link className="chip" to={`/topicos/${id}`} lang={topicTitle.lang(id)}>
                      {topicTitle(id)}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          {lastDemonstrated && (
            <p className="muted small built-last">
              {t.rich('progress.built.lastDemonstrated', {
                topic: <TopicTitle id={lastDemonstrated.topicId} />,
                date: formatDate(lastDemonstrated.acceptedAt),
              })}
            </p>
          )}
        </>
      )}
    </section>
  )
}
