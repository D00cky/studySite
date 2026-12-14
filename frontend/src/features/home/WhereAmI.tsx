import { Link } from 'react-router'
import type { Roadmap, Stage, TopicProgress } from '../../api/types'
import { Loading } from '../../components/Status'
import { StageTitle } from '../../components/TopicTitle'
import { useLocale, useT } from '../../i18n'
import { useLabels } from '../../lib/labels'
import { actionStageNote, curriculumPosition, stageOfTopic, type CurriculumPosition, type StripState } from './derive'

/** Estados da faixa, na ordem da legenda; o texto (home.where.state.*) vai para o leitor de tela. */
const STATES: StripState[] = ['done', 'partial', 'current', 'todo']

/**
 * Título sem o prefixo do tipo ("Ramo: x" → "x"), já que o tipo aparece ao lado. O conteúdo
 * ainda vem em pt-BR, então o prefixo "Ramo:" sai também com a interface em outro idioma.
 */
const withoutKind = (title: string, kindLabel: string) => {
  for (const prefix of new Set([`${kindLabel}:`, 'Ramo:'])) if (title.startsWith(prefix)) return title.slice(prefix.length).trim()
  return title
}

/**
 * Por que esta etapa: a mais antiga em aberto do tronco ou a do tópico sugerido. Se a próxima
 * ação for de outra etapa, diz isso em vez de deixar dois números sem explicação.
 */
function WhyThisStage({ pos, actionStage }: { pos: CurriculumPosition; actionStage?: Stage }) {
  const t = useT()
  const { locale } = useLocale()
  const why =
    pos.kind === 'core'
      ? pos.oldestOpen?.id === pos.stage.id
        ? t('home.where.whyOldest')
        : t('home.where.whySuggested')
      : undefined
  const ahead = actionStageNote(pos, actionStage, locale)
  if (!why && !ahead) return null
  return (
    <>
      {why && <p className="where-why">{why}</p>}
      {ahead && <p className="where-ahead">{ahead}</p>}
    </>
  )
}

/** Área da etapa atual (e o time, nos ramos Red/Blue), em texto discreto; o placar continua sendo o do tronco. */
function StageArea({ roadmap, stage }: { roadmap?: Roadmap; stage: Stage }) {
  const t = useT()
  const labels = useLabels()
  const area = roadmap?.areas?.find((a) => a.id === stage.area)?.title
  if (!area) return null
  return (
    <p className="where-area">
      {stage.team ? t('home.where.areaTeam', { area, team: labels.team[stage.team] }) : t('home.where.area', { area })}
    </p>
  )
}

/** "Onde você está": etapa atual, placar do tronco e a faixa das etapas. */
export function WhereAmI({
  roadmap,
  progress,
  topicId,
  actionTopicId,
}: {
  roadmap?: Roadmap
  progress?: Record<string, TopicProgress>
  /** Tópico que define a etapa: o sugerido pelo roadmap ou o da próxima ação. */
  topicId?: string
  /** Tópico da próxima ação; se for de outra etapa, uma linha explica a diferença. */
  actionTopicId?: string
}) {
  const t = useT()
  const { locale } = useLocale()
  const pos = progress ? curriculumPosition(roadmap, progress, topicId, locale) : undefined
  const actionStage = stageOfTopic(roadmap, actionTopicId)
  return (
    <section className="panel home-where" aria-labelledby="where-title">
      <div className="where-head">
        <div>
          <h2 id="where-title">{t('home.where.title')}</h2>
          {pos && (
            <p className="where-stage">
              {pos.kind === 'core' ? t('home.where.stageOf', { index: pos.index ?? 0, total: pos.coreTotal }) : pos.kindLabel} ·{' '}
              <strong>
                <StageTitle stage={pos.stage} text={(s) => withoutKind(s.title, pos.kindLabel)} />
              </strong>
            </p>
          )}
          {pos && <StageArea roadmap={roadmap} stage={pos.stage} />}
          {pos && <WhyThisStage pos={pos} actionStage={actionStage} />}
        </div>
        {pos && (
          <p className="big-stat">
            <span className="num">
              {pos.coreDemonstrated}
              <span className="of">/{pos.coreTopicTotal}</span>
            </span>
            <span className="cap">{t('home.where.coreDemonstrated')}</span>
            {pos.branchDemonstrated > 0 && (
              <span className="cap">{t('home.where.branchDemonstrated', { count: pos.branchDemonstrated })}</span>
            )}
          </p>
        )}
      </div>
      {!pos ? (
        <Loading count={2} />
      ) : (
        <>
          <ol className="stage-strip" aria-label={t('home.where.strip')}>
            {pos.strip.map((s) => (
              <li
                key={s.stage.id}
                className={`sg sg-${s.state}`}
                aria-current={s.state === 'current' ? 'step' : undefined}
                title={`${s.index}. ${s.stage.title}`}
              >
                <span className="sg-bar" aria-hidden="true" />
                <span className="sg-n" aria-hidden="true">
                  {s.index}
                </span>
                <span className="visually-hidden">
                  {t.rich('home.where.stripItem', {
                    index: s.index,
                    stage: <StageTitle stage={s.stage} />,
                    state: t(`home.where.state.${s.state}`),
                    demonstrated: s.demonstrated,
                    total: s.total,
                  })}
                </span>
              </li>
            ))}
          </ol>
          <p className="strip-legend" aria-hidden="true">
            {STATES.map((s) => (
              <span key={s}>
                <span className={`lg lg-${s}`} />
                {t(`home.where.state.${s}`)}
              </span>
            ))}
          </p>
          <p className="where-sub">
            {t(pos.kind === 'core' ? 'home.where.stageScore' : 'home.where.branchScore', {
              demonstrated: pos.demonstrated,
              count: pos.total,
            })}
            {pos.next && (
              <span className="muted">
                {' '}
                {t('home.where.after', { index: pos.index! + 1, stage: pos.next.title })}
              </span>
            )}
          </p>
        </>
      )}
      <p className="more">
        <Link to="/progresso">{t('home.where.seeProgress')}</Link>
        <Link to="/roadmap">{t('home.where.seeRoadmap')}</Link>
      </p>
    </section>
  )
}
