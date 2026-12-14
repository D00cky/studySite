import { useState, type MouseEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Area, Stage, StageSection, TopicProgress, TopicSummary } from '../../api/types'
import { TeamTag } from '../../components/TeamTag'
import { StageTitle } from '../../components/TopicTitle'
import { useT } from '../../i18n'
import { PROGRESS_TONE } from '../../lib/format'
import { stageTitle } from '../../lib/stageTitle'
import { contentLang, type ContentLangOf } from '../../lib/translation'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { branchAnchor } from './branchAnchor'
import { useNodeLabel } from './nodeLabel'
import { NextMarker, TopicStatus } from './status'

interface Props {
  areas: Area[]
  /** Todas as etapas, já em ordem de `order` (o ponto de saída de um ramo pode estar fora do filtro). */
  stages: Stage[]
  /** Tópicos visíveis (filtro de área e busca já aplicados). */
  topics: TopicSummary[]
  progress: Record<string, TopicProgress>
  nextTopicId?: string
  /** Etapa onde a pessoa está: leva "Você está aqui" e começa aberta em tela estreita. */
  currentStageId?: string
  /** Busca ativa: todas as etapas com resultado começam abertas. */
  searching: boolean
  selectedId: string | null
  onSelect: (topicId: string, trigger: HTMLElement) => void
}

type Shared = Pick<Props, 'progress' | 'nextTopicId' | 'selectedId' | 'onSelect'>
/** Salto interno (âncora #etapa-… ou #ramo-…): abre o destino e leva o foco ao título dele. */
type Jump = (e: MouseEvent<HTMLAnchorElement>, stageId: string, anchorId: string) => void

const etapa = (id: string) => `etapa-${id}`
const ramo = (id: string) => `ramo-${id}`

/**
 * Trilha, a visão primária do roadmap. HTML semântico, sem role="tree": o tronco comum é
 * uma <ol> (uma etapa por item, com uma <ul> única de tópicos na ordem do conteúdo) e os
 * ramos opcionais são cartões numa grade à parte, fora da espinha. Cada ramo diz de qual
 * etapa sai (branchAnchor) e a etapa leva o link para ele. Red Team e Blue Team são cartões
 * irmãos: saem da mesma etapa como dois links, sem nenhum conector entre eles.
 *
 * Recolhimento: a partir de 56rem tudo começa aberto (a visão de conjunto); abaixo disso,
 * só a etapa atual. Com busca ativa, tudo que tem resultado abre. A lista recolhida usa
 * `hidden`, que a tira da árvore de acessibilidade e do Tab. O estado não vai para a URL;
 * a página remonta a Trilha ao entrar e sair da busca, então as escolhas valem por modo.
 */
export function RoadmapTrail({ areas, stages, topics, currentStageId, searching, ...shared }: Props) {
  const t = useT()
  const wide = useMediaQuery('(min-width: 56rem)')
  const [chosen, setChosen] = useState<Record<string, boolean>>({})
  const areaTitle = (id: string) => areas.find((a) => a.id === id)?.title ?? id
  const hasTopics = (s: Stage) => topics.some((topic) => topic.stage === s.id)
  const core = stages.filter((s) => s.kind === 'core' && hasTopics(s))
  const branches = stages.filter((s) => s.kind === 'branch' && hasTopics(s))
  const rendered = new Set(core.map((s) => s.id))
  const anchorOf = new Map(branches.map((b) => [b.id, branchAnchor(b, stages)]))
  const currentShown = [...core, ...branches].find((s) => s.id === currentStageId)

  const isOpen = (s: Stage) => chosen[s.id] ?? (searching || wide || s.id === currentStageId)
  const toggle = (s: Stage) => setChosen((c) => ({ ...c, [s.id]: !isOpen(s) }))
  const jump: Jump = (e, stageId, anchorId) => {
    e.preventDefault()
    // Abre já (síncrono) para o título existir aberto antes de receber o foco.
    flushSync(() => setChosen((c) => ({ ...c, [stageId]: true })))
    const heading = document.getElementById(anchorId)?.querySelector<HTMLElement>('h3')
    heading?.scrollIntoView({ block: 'start' })
    heading?.focus({ preventScroll: true })
  }

  const card = (stage: Stage, children?: ReactNode) => (
    <StageCard
      stage={stage}
      areaTitle={areaTitle(stage.area)}
      topics={topics}
      isCurrent={stage.id === currentStageId}
      expanded={isOpen(stage)}
      onToggle={() => toggle(stage)}
      {...shared}
    >
      {children}
    </StageCard>
  )

  return (
    <div className="trail-wrap">
      {currentShown && (
        <p className="trail-jump">
          <a
            href={`#${currentShown.kind === 'core' ? etapa(currentShown.id) : ramo(currentShown.id)}`}
            onClick={(e) => jump(e, currentShown.id, currentShown.kind === 'core' ? etapa(currentShown.id) : ramo(currentShown.id))}
          >
            {t('roadmap.trail.goToCurrent')}
          </a>
        </p>
      )}
      {core.length > 0 && (
        <section className="trail-section" aria-labelledby="trilha-tronco">
          <h2 id="trilha-tronco">{t('roadmap.trail.core')}</h2>
          <ol className="trail" aria-label={t('roadmap.trail.label')}>
            {core.map((stage) => (
              <li
                key={stage.id}
                id={etapa(stage.id)}
                className={`trail-stage area-${stage.area}${stage.id === currentStageId ? ' is-current' : ''}`}
              >
                {card(stage)}
                <Forks branches={branches.filter((b) => anchorOf.get(b.id)?.id === stage.id)} jump={jump} />
              </li>
            ))}
          </ol>
        </section>
      )}
      {branches.length > 0 && (
        <section className="trail-section" aria-labelledby="trilha-ramos">
          <h2 id="trilha-ramos">{t('roadmap.trail.branches')}</h2>
          <p className="muted">{t('roadmap.trail.branchesIntro')}</p>
          <ul className="branch-grid" aria-label={t('roadmap.trail.branches')}>
            {branches.map((branch) => {
              const anchor = anchorOf.get(branch.id)
              return (
                <li
                  key={branch.id}
                  id={ramo(branch.id)}
                  className={`branch-card area-${branch.area}${branch.id === currentStageId ? ' is-current' : ''}`}
                >
                  {card(
                    branch,
                    anchor && (
                      <p className="branch-from">
                        {t.rich('roadmap.trail.leavesFrom', {
                          order: anchor.order,
                          // Etapa fora do filtro de área: texto, sem link para âncora inexistente.
                          stage: rendered.has(anchor.id) ? (
                            <a href={`#${etapa(anchor.id)}`} onClick={(e) => jump(e, anchor.id, etapa(anchor.id))}>
                              <StageTitle stage={anchor} />
                            </a>
                          ) : (
                            <StageTitle stage={anchor} />
                          ),
                        })}
                      </p>
                    ),
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}

/** Links da etapa para os ramos que saem dela (irmãos, sem ordem de precedência entre si). */
function Forks({ branches, jump }: { branches: Stage[]; jump: Jump }) {
  const t = useT()
  if (branches.length === 0) return null
  return (
    <ul className="trail-forks" aria-label={t('roadmap.trail.forks')}>
      {branches.map((b) => (
        <li key={b.id}>
          <a className="trail-fork" href={`#${ramo(b.id)}`} onClick={(e) => jump(e, b.id, ramo(b.id))}>
            {t.rich('roadmap.trail.fork', { branch: <StageTitle stage={b} text={stageTitle} /> })}
          </a>
        </li>
      ))}
    </ul>
  )
}

/** Cartão de etapa (tronco) ou de ramo, com o botão de recolher e a lista dos seus tópicos. */
function StageCard({
  stage,
  areaTitle,
  topics,
  isCurrent,
  expanded,
  onToggle,
  children,
  progress,
  nextTopicId,
  selectedId,
  onSelect,
}: Shared & {
  stage: Stage
  areaTitle: string
  topics: TopicSummary[]
  isCurrent: boolean
  expanded: boolean
  onToggle: () => void
  children?: ReactNode
}) {
  const t = useT()
  const inStage = topics.filter((topic) => topic.stage === stage.id)
  const demonstrated = countDemonstrated(inStage, progress)
  const done = inStage.length > 0 && demonstrated === inStage.length
  const isCore = stage.kind === 'core'
  const listId = `topicos-${stage.id}`
  const langOf = contentLang(stage.translation)
  const groups = sectionGroups(stage, inStage)
  const sectioned = groups.some((g) => g.section)
  const topicList = { progress, nextTopicId, selectedId, onSelect }

  return (
    <>
      <div className={`trail-stage-node${done ? ' is-done' : ''}`}>
        {isCore && (
          <span className="trail-stage-num" aria-hidden="true">
            {done ? '✓' : stage.order}
          </span>
        )}
        <div className="trail-stage-body">
          {/* tabIndex -1: alvo de foco dos saltos internos ("Ir para onde estou", links de ramo). */}
          <h3 tabIndex={-1}>
            {isCore && (
              <>
                <span className="visually-hidden">{t('roadmap.trail.stageNumber', { order: stage.order })}</span>{' '}
              </>
            )}
            <StageTitle stage={stage} text={stageTitle} />
          </h3>
          {/* Área (nome em texto; a cor só reforça) e, nos ramos de cyber, o time. */}
          <p className="trail-stage-area">
            <span className="area-dot" aria-hidden="true" />
            <span>{areaTitle}</span>
            {stage.team && <TeamTag team={stage.team} />}
          </p>
          {children}
          <p className="trail-stage-summary" lang={langOf('summary')}>
            {stage.summary}
          </p>
          <p className="trail-stage-meta">
            {isCurrent && <span className="here-marker">{t('roadmap.youAreHere')}</span>}
            <span>
              {t('roadmap.demonstratedOf', { demonstrated, total: inStage.length })}
              {stage.status === 'planned' && t('roadmap.trail.overview')}
            </span>
            {/* A barra só reforça o número ao lado. */}
            <progress className="stage-meter" max={inStage.length} value={demonstrated} aria-hidden="true" />
          </p>
          <button type="button" className="trail-toggle" aria-expanded={expanded} aria-controls={listId} onClick={onToggle}>
            {t(expanded ? 'roadmap.trail.hide' : 'roadmap.trail.show')}{' '}
            <span className="visually-hidden">
              {t.rich('roadmap.trail.toggleOf', { stage: <StageTitle stage={stage} text={stageTitle} /> })}
            </span>
          </button>
        </div>
      </div>
      {sectioned ? (
        // Etapa com seções: lista de seções, cada uma com h4, resumo, contagem e a lista dos seus tópicos.
        <ul
          id={listId}
          className="trail-groups"
          aria-label={t('roadmap.trail.sectionsOf', { stage: stageTitle(stage) })}
          hidden={!expanded}
        >
          {groups.map((group) => (
            <li key={group.section?.id ?? `sem-secao-${group.topics[0]!.id}`} className="trail-group">
              {group.section && (
                <SectionHead section={group.section} langOf={langOf} topics={group.topics} progress={progress} />
              )}
              <TopicList
                topics={group.topics}
                label={t('roadmap.trail.topicsOf', { stage: group.section?.title ?? stageTitle(stage) })}
                column={!isCore}
                {...topicList}
              />
            </li>
          ))}
        </ul>
      ) : (
        <TopicList
          id={listId}
          topics={inStage}
          label={t('roadmap.trail.topicsOf', { stage: stageTitle(stage) })}
          column={!isCore}
          hidden={!expanded}
          {...topicList}
        />
      )}
    </>
  )
}

const countDemonstrated = (items: TopicSummary[], progress: Shared['progress']) =>
  items.filter((topic) => progress[topic.id]?.status === 'demonstrated').length

interface Group {
  /** Seção declarada da etapa; undefined = tópicos sem seção (ou com seção desconhecida). */
  section?: StageSection
  topics: TopicSummary[]
}

/**
 * Agrupa os tópicos por seção em blocos contíguos, na ordem em que chegam. O validador garante
 * que cada seção é contígua e segue a ordem declarada, então não há reordenação. Sem seções
 * declaradas, devolve um bloco só.
 */
function sectionGroups(stage: Stage, items: TopicSummary[]): Group[] {
  const byId = new Map((stage.sections ?? []).map((s) => [s.id, s]))
  const groups: Group[] = []
  for (const topic of items) {
    const section = topic.section ? byId.get(topic.section) : undefined
    const last = groups.at(-1)
    if (last && last.section === section) last.topics.push(topic)
    else groups.push({ section, topics: [topic] })
  }
  return groups
}

/** Cabeçalho discreto da seção: título (h4, abaixo do h3 da etapa), "X/Y demonstrados" e o resumo curto. */
function SectionHead({
  section,
  langOf,
  topics,
  progress,
}: {
  section: StageSection
  langOf: ContentLangOf
  topics: TopicSummary[]
  progress: Shared['progress']
}) {
  const t = useT()
  const sectionLang = (field: string) => langOf(`sections[${section.id}].${field}`)
  return (
    <>
      <div className="trail-group-head">
        <h4 lang={sectionLang('title')}>{section.title}</h4>
        <span className="trail-group-count">
          {t('roadmap.demonstratedOf', { demonstrated: countDemonstrated(topics, progress), total: topics.length })}
        </span>
      </div>
      {section.summary && (
        <p className="trail-group-summary" lang={sectionLang('summary')}>
          {section.summary}
        </p>
      )}
    </>
  )
}

/** Lista de tópicos (da etapa inteira ou de uma seção), cada um um botão que abre o painel. */
function TopicList({
  id,
  topics,
  label,
  column,
  hidden,
  progress,
  nextTopicId,
  selectedId,
  onSelect,
}: Shared & { id?: string; topics: TopicSummary[]; label: string; column: boolean; hidden?: boolean }) {
  const nodeLabel = useNodeLabel()
  return (
    <ul id={id} className={`trail-topics${column ? ' is-column' : ''}`} aria-label={label} hidden={hidden}>
      {topics.map((topic) => {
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
  )
}
