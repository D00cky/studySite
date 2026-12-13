import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Course } from '../../api/types'
import { InlineMarkdown } from '../../components/Markdown'
import { TranslationBadge } from '../../components/TranslationBadge'
import { useT } from '../../i18n'
import { useDates } from '../../lib/format'
import { useLabels } from '../../lib/labels'
import { contentLang } from '../../lib/translation'
import type { TopicTitles } from '../../lib/useTopicTitles'

/**
 * Link externo para o curso. O texto visível é o título (ou "Abrir curso"); o nome acessível
 * é sempre "Abrir curso: {título} (abre em nova aba)", único na página.
 */
function CourseLink({ course, children, className }: { course: Course; children: ReactNode; className?: string }) {
  const t = useT()
  const label = t('courses.card.openNamed', { title: course.title, newTab: t('common.newTab') })
  return (
    <a href={course.url} target="_blank" rel="noopener noreferrer" className={className} aria-label={label}>
      {children}
    </a>
  )
}

/** "Verificado em 1 de dez. de 2026" ou, sem conferência, "Ainda não verificado" em texto. */
function Verification({ course }: { course: Course }) {
  const t = useT()
  const fmt = useDates()
  const v = course.verification
  return v.status === 'verified' && v.checkedOn ? (
    <span className="course-verified">{t('courses.card.verifiedOn', { date: fmt.date(v.checkedOn) })}</span>
  ) : (
    <span className="tag tag-warning">{t('courses.card.notVerified')}</span>
  )
}

/** Card completo da página /cursos. */
export function CourseCard({
  course,
  topicTitle,
  stagesLabel,
  showTranslationBadge = true,
}: {
  course: Course
  topicTitle: TopicTitles
  /** "1, 3, ramo X": as etapas do curso na ordem do currículo. */
  stagesLabel: (ids: string[]) => string
  /** Mostrar o selo de tradução (falso quando o grupo já tem um aviso único). */
  showTranslationBadge?: boolean
}) {
  const titleId = useId()
  const t = useT()
  const L = useLabels()
  // Só why, caveat, effort e prerequisitesNote são texto nosso (o título é da fonte).
  const langOf = contentLang(course.translation)
  return (
    <article className="panel course-card" aria-labelledby={titleId}>
      <header className="course-head">
        <h3 id={titleId} className="course-title">
          {course.title}
        </h3>
        <p className="course-meta">
          {[course.institution, L.platform[course.platform] ?? course.platform, course.term].filter(Boolean).join(' · ')}
        </p>
      </header>

      <ul className="course-facts" aria-label={t('courses.card.facts')}>
        <li className="tag">{L.language[course.language]}</li>
        <li className={`tag ${course.access === 'audit' ? 'tag-warning' : 'tag-success'}`}>{L.courseAccess[course.access]}</li>
        {course.certificate && <li className="tag">{L.certificate[course.certificate]}</li>}
        {showTranslationBadge && course.translation && (course.translation.status === 'draft' || course.translation.status === 'missing') && (
          <li>
            <TranslationBadge translation={course.translation} />
          </li>
        )}
        {course.otherLanguages.length > 0 && (
          <li className="tag">
            {t('courses.card.alsoIn', {
              languages: course.otherLanguages.map((l) => L.language[l as Course['language']] ?? l).join(', '),
            })}
          </li>
        )}
      </ul>

      <p className="course-why" lang={langOf('why')}>
        <InlineMarkdown text={course.why} />
      </p>
      {course.effort && (
        <p className="small course-effort">
          <span className="muted">{t('courses.card.effort')}</span> <span lang={langOf('effort')}>{course.effort}</span>
        </p>
      )}
      {course.prerequisitesNote && (
        <p className="small course-effort">
          <span className="muted">{t('courses.card.before')}</span>{' '}
          <span lang={langOf('prerequisitesNote')}>
            <InlineMarkdown text={course.prerequisitesNote} />
          </span>
        </p>
      )}
      {course.caveat && (
        <p className="callout callout-warning course-caveat">
          <strong>{t('courses.card.caveat')}</strong>{' '}
          <span lang={langOf('caveat')}>
            <InlineMarkdown text={course.caveat} />
          </span>
        </p>
      )}

      {course.units.length > 0 && (
        <div className="course-units">
          <h4 className="course-sub">{t('courses.card.units')}</h4>
          <ol className="course-unit-list">
            {course.units.map((u) => (
              <li key={u.title}>
                {u.url ? (
                  <a href={u.url} target="_blank" rel="noopener noreferrer">
                    {u.title}
                    <span className="visually-hidden"> {t('courses.card.unitNewTab', { course: course.title })}</span>
                  </a>
                ) : (
                  u.title
                )}
                {u.topics.length > 0 && (
                  <span className="muted small">
                    {' · '}
                    {u.topics.map((id, i) => (
                      <span key={id}>
                        {i > 0 && ', '}
                        <span lang={topicTitle.lang(id)}>{topicTitle(id)}</span>
                      </span>
                    ))}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {course.topics.length > 0 && (
        <div>
          <h4 className="course-sub">{t('courses.card.topics')}</h4>
          <ul className="chip-list">
            {course.topics.map((t) => (
              <li key={t}>
                <Link to={`/topicos/${t}`} className="chip" lang={topicTitle.lang(t)}>
                  {topicTitle(t)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <footer className="course-foot">
        <CourseLink course={course} className="button button-secondary">
          {t('courses.card.open')} <span aria-hidden="true">↗</span>
        </CourseLink>
        <p className="small muted course-foot-meta">
          {course.stages.length > 1 && `${t('courses.card.stages', { stages: stagesLabel(course.stages) })} · `}
          <Verification course={course} />
        </p>
      </footer>
    </article>
  )
}

/** Item compacto para a página do tópico: título, instituição, idioma e acesso. */
export function CourseItem({ course }: { course: Course }) {
  const L = useLabels()
  return (
    <li className="course-item">
      <CourseLink course={course} className="course-item-title">
        {course.title}
      </CourseLink>
      <span className="muted small">
        {course.institution} · {L.language[course.language]} · {L.courseAccess[course.access]}
        {course.effort && <> · {course.effort}</>}
      </span>
    </li>
  )
}
