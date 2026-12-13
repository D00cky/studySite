import { Link } from 'react-router'
import { useProjects } from '../../api/queries'
import type { ProjectSummary } from '../../api/types'
import { InlineMarkdown } from '../../components/Markdown'
import { ErrorMessage, Loading } from '../../components/Status'
import { TranslationBadge, TranslationNotice } from '../../components/TranslationBadge'
import { useT } from '../../i18n'
import { useDates } from '../../lib/format'
import { contentLang, summarizeTranslation } from '../../lib/translation'
import { useTopicTitles } from '../../lib/useTopicTitles'

// O id vira âncora (#grupo-construa) e fica em português, como as URLs; o texto vem do i18n.
const GROUPS = [
  { id: 'construa', key: 'build', file: 'build-your-own/', match: (p: ProjectSummary) => p.track === 'build' },
  { id: 'laboratorios', key: 'labs', file: 'labs/', match: (p: ProjectSummary) => p.track === 'lab' && !p.cumulative },
  { id: 'cumulativo', key: 'cumulative', file: 'platform/', match: (p: ProjectSummary) => p.cumulative },
]

export function ProjectsPage() {
  const { data, error, isPending } = useProjects()
  const topicTitle = useTopicTitles()
  const t = useT()
  const fmt = useDates()
  return (
    <>
      <header className="page-hero prose">
        <p className="eyebrow">{t('projects.eyebrow')}</p>
        <h1>{t('projects.title')}</h1>
        <p>{t('projects.intro')}</p>
      </header>
      {isPending && <Loading variant="cards" count={6} />}
      <ErrorMessage error={error} />
      {data &&
        GROUPS.map((group) => {
          const projects = data.filter(group.match)
          if (projects.length === 0) return null
          const summary = summarizeTranslation(projects)
          return (
            <section key={group.id} className="project-group" aria-labelledby={`grupo-${group.id}`}>
              <h2 id={`grupo-${group.id}`}>{t(`projects.groups.${group.key}.title`)}</h2>
              <p className="muted prose">{t(`projects.groups.${group.key}.intro`)}</p>
              <TranslationNotice status={summary.notice} />
              <ul className="card-grid">
                {projects.map((p) => {
                  const langOf = contentLang(p.translation)
                  return (
                  <li key={p.id}>
                    <article className={`project-card track-${p.track}`}>
                      <p className="project-card-file" aria-hidden="true">
                        {group.file}
                        {p.id}
                      </p>
                      <h3 className="project-card-title">
                        <Link to={`/projetos/${p.id}`} lang={langOf('title')}>
                          {p.title}
                        </Link>
                      </h3>
                      <p className="project-card-question" lang={langOf('question')}>
                        <InlineMarkdown text={p.question} />
                      </p>
                      {p.topics.length > 0 && (
                        <ul className="chip-list" aria-label={t('projects.card.topics')}>
                          {p.topics.slice(0, 4).map((id) => (
                            <li key={id} className="chip">
                              {topicTitle(id)}
                            </li>
                          ))}
                          {p.topics.length > 4 && <li className="chip chip-more">+{p.topics.length - 4}</li>}
                        </ul>
                      )}
                      <div className="project-card-foot">
                        {p.milestoneCount > 0 && (
                          <span>{t('projects.card.milestones', { count: p.milestoneCount, duration: fmt.minutes(p.minutes) })}</span>
                        )}
                        {p.cumulative && <span className="tag tag-accent">{t('projects.card.cumulative')}</span>}
                        {p.status === 'planned' && <span className="tag">{t('projects.card.planned')}</span>}
                        {summary.badgeFor(p.translation) && <TranslationBadge translation={p.translation} />}
                      </div>
                    </article>
                  </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
    </>
  )
}
