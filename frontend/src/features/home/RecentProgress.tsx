import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useActivity } from '../../api/queries'
import type { ActivityEvent, ActivityEventType } from '../../api/types'
import { ProgressTag } from '../../components/ProgressTag'
import { EmptyState, ErrorMessage, Loading } from '../../components/Status'
import { TopicTitle } from '../../components/TopicTitle'
import { useT, type TFunction } from '../../i18n'
import type { TopicTitles } from '../../lib/useTopicTitles'

/** Tipos de registro na ordem em que aparecem; o rótulo (singular/plural) é home.advanced.event.<tipo>. */
const EVENT_ORDER: ActivityEventType[] = [
  'review_accepted',
  'feedback_received',
  'evidence_created',
  'attempt_submitted',
  'attempt_started',
  'self_assessed',
  'resource_finished',
  'resource_opened',
  'focus_completed',
]

/** Até 3 tópicos distintos do grupo, para dizer "em quê" sem listar evento por evento. */
function topicsOf(events: ActivityEvent[], t: TFunction): ReactNode {
  const ids = [...new Set(events.map((e) => e.topicId).filter((id): id is string => Boolean(id)))]
  if (ids.length === 0) return null
  // Cada título é um elemento (lang="pt-BR" quando caiu no fallback), separado por vírgula.
  const names = ids.slice(0, 3).map((id, i) => (
    <Fragment key={id}>
      {i > 0 && ', '}
      <TopicTitle id={id} />
    </Fragment>
  ))
  return ids.length > 3 ? t.rich('home.advanced.moreTopics', { topics: names, count: ids.length - 3 }) : names
}

/**
 * "O que avançou": mudanças de status e registros dos últimos 7 dias. Sem atividade,
 * diz isso e oferece a próxima ação, sem zeros nem números de enfeite.
 */
export function RecentProgress({
  topicTitle,
  emptyAction,
}: {
  topicTitle: TopicTitles
  emptyAction?: { to: string; label: ReactNode }
}) {
  const t = useT()
  const { data, error, isPending } = useActivity(7)
  const changes = data?.topics.filter((x) => x.statusAtStart !== x.statusNow) ?? []
  const groups = EVENT_ORDER.map((type) => {
    const events = data?.events.filter((e) => e.type === type) ?? []
    return { type, events, label: t(`home.advanced.event.${type}`, { count: events.length }) }
  }).filter((g) => g.events.length > 0)

  return (
    <section className="panel home-adv" aria-labelledby="adv-title">
      <h2>
        <span id="adv-title">{t('home.advanced.title')}</span> <span className="heading-meta">{t('home.advanced.meta')}</span>
      </h2>
      {isPending && <Loading count={3} />}
      <ErrorMessage error={error} />
      {data && groups.length === 0 && changes.length === 0 && (
        <EmptyState title={t('home.advanced.emptyTitle')} action={emptyAction}>
          {t('home.advanced.emptyBody')}
        </EmptyState>
      )}
      {data && changes.length > 0 && (
        <>
          <h3 id="adv-changes-title" className="home-sub">
            {t('home.advanced.changesTitle')}
          </h3>
          <ul className="rows" aria-labelledby="adv-changes-title">
            {changes.map((c) => (
              <li key={c.topicId} className="change-row">
                <Link to={`/topicos/${c.topicId}`} lang={topicTitle.lang(c.topicId)}>
                  {topicTitle(c.topicId)}
                </Link>
                <span className="change">
                  <ProgressTag status={c.statusAtStart} />
                  <span aria-hidden="true">→</span>
                  <span className="visually-hidden"> {t('home.advanced.to')} </span>
                  <ProgressTag status={c.statusNow} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {data && groups.length > 0 && (
        <>
          <h3 id="adv-records-title" className="home-sub">
            {t('home.advanced.recordsTitle')}
          </h3>
          <ul className="rows tight" aria-labelledby="adv-records-title">
            {groups.map((g) => (
              <li key={g.type}>
                <span>
                  <span className="count-n">{g.events.length}</span> {g.label}
                </span>
                <span className="meta">
                  {topicsOf(g.events, t)}
                  {g.type === 'resource_opened' && (
                    <>
                      {topicsOf(g.events, t) && ' · '}
                      {t('home.advanced.openedNote')}
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
