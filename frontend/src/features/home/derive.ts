import type { ContinueView, Roadmap, Stage, TopicProgress, TopicSummary } from '../../api/types'
import { DEFAULT_LOCALE, type Locale } from '../../i18n/locales'
import { translate } from '../../i18n/translate'
import { labelsFor } from '../../lib/labels'

/** Estado de uma etapa na faixa do tronco comum. */
export type StripState = 'done' | 'partial' | 'current' | 'todo'

export interface StripStage {
  stage: Stage
  /** Posição 1..N entre as etapas do tronco, pela ordem do currículo. */
  index: number
  total: number
  demonstrated: number
  state: StripState
}

export interface CurriculumPosition {
  stage: Stage
  kind: Stage['kind']
  /** "Tronco comum" ou "Ramo" (common.stageKind), no idioma pedido. */
  kindLabel: string
  /** Posição da etapa no tronco; tópico de ramo não tem. */
  index?: number
  coreTotal: number
  /** Demonstrados e total de tópicos da etapa atual. */
  demonstrated: number
  total: number
  /** Próxima etapa do tronco depois da atual (para ramo, não há). */
  next?: Stage
  /** Tópicos da etapa atual ainda não demonstrados, na ordem do currículo. */
  remaining: TopicSummary[]
  /** Demonstrados no tronco sobre todos os tópicos do tronco (inclusive os planejados). */
  coreDemonstrated: number
  coreTopicTotal: number
  branchDemonstrated: number
  strip: StripStage[]
  /** Primeira etapa do tronco ainda não concluída (pode ser outra que não a da posição). */
  oldestOpen?: Stage
}

const isDemonstrated = (progress: Record<string, TopicProgress>, id: string) => progress[id]?.status === 'demonstrated'
const isStarted = (progress: Record<string, TopicProgress>, id: string) =>
  (progress[id]?.status ?? 'not_started') !== 'not_started'

/**
 * Onde a pessoa está no currículo: a etapa do tópico dado (o sugerido pelo roadmap ou o da
 * próxima ação), o placar dessa etapa e a faixa de etapas do tronco. Sem tópico conhecido,
 * a etapa atual é a primeira do tronco ainda não concluída.
 */
export function curriculumPosition(
  roadmap: Roadmap | undefined,
  progress: Record<string, TopicProgress>,
  topicId: string | undefined,
  locale: Locale = DEFAULT_LOCALE,
): CurriculumPosition | undefined {
  if (!roadmap) return undefined
  const core = roadmap.stages.filter((s) => s.kind === 'core').sort((a, b) => a.order - b.order)
  const topicsOf = (stageId: string) => roadmap.topics.filter((t) => t.stage === stageId)
  const count = (stageId: string) => {
    const ts = topicsOf(stageId)
    return {
      total: ts.length,
      demonstrated: ts.filter((t) => isDemonstrated(progress, t.id)).length,
      started: ts.some((t) => isStarted(progress, t.id)),
    }
  }

  const fromTopic = roadmap.stages.find((s) => s.id === roadmap.topics.find((t) => t.id === topicId)?.stage)
  const firstOpen = core.find((s) => {
    const c = count(s.id)
    return c.demonstrated < c.total
  })
  const stage = fromTopic ?? firstOpen ?? core.at(-1)
  if (!stage) return undefined

  const coreIndex = core.findIndex((s) => s.id === stage.id)
  const strip = core.map((s, i): StripStage => {
    const c = count(s.id)
    const state: StripState =
      s.id === stage.id
        ? 'current'
        : c.total > 0 && c.demonstrated === c.total
          ? 'done'
          : c.started || c.demonstrated > 0
            ? 'partial'
            : 'todo'
    return { stage: s, index: i + 1, total: c.total, demonstrated: c.demonstrated, state }
  })

  const coreIds = new Set(core.map((s) => s.id))
  const coreTopics = roadmap.topics.filter((t) => coreIds.has(t.stage))
  const branchTopics = roadmap.topics.filter((t) => !coreIds.has(t.stage))
  const here = count(stage.id)

  return {
    stage,
    kind: stage.kind,
    kindLabel: labelsFor(locale).stageKind[stage.kind],
    index: coreIndex >= 0 ? coreIndex + 1 : undefined,
    coreTotal: core.length,
    demonstrated: here.demonstrated,
    total: here.total,
    next: coreIndex >= 0 ? core[coreIndex + 1] : undefined,
    remaining: topicsOf(stage.id).filter((t) => !isDemonstrated(progress, t.id)),
    coreDemonstrated: coreTopics.filter((t) => isDemonstrated(progress, t.id)).length,
    coreTopicTotal: coreTopics.length,
    branchDemonstrated: branchTopics.filter((t) => isDemonstrated(progress, t.id)).length,
    strip,
    oldestOpen: firstOpen,
  }
}

/** Etapa de um tópico no roadmap (tronco ou ramo). */
export function stageOfTopic(roadmap: Roadmap | undefined, topicId: string | undefined): Stage | undefined {
  const stageId = roadmap?.topics.find((t) => t.id === topicId)?.stage
  return stageId ? roadmap?.stages.find((s) => s.id === stageId) : undefined
}

/**
 * Se a próxima ação é de outra etapa que não a da posição, a frase que explica isso (a home e
 * /progresso usam a mesma, para "onde estou" ter uma resposta só). Mesma etapa: undefined.
 */
export function actionStageNote(
  pos: CurriculumPosition,
  actionStage: Stage | undefined,
  locale: Locale = DEFAULT_LOCALE,
): string | undefined {
  if (!actionStage || actionStage.id === pos.stage.id) return undefined
  const stage = actionStage.title
  if (actionStage.kind === 'branch') return translate(locale, 'home.where.aheadBranch', { stage: stage.replace(/^Ramo:\s*/, '') })
  const index = pos.strip.find((s) => s.stage.id === actionStage.id)?.index
  if (index === undefined) return undefined
  if (pos.index !== undefined && index > pos.index) return translate(locale, 'home.where.aheadLater', { index, stage })
  return translate(locale, 'home.where.aheadEarlier', { index, stage })
}

/** Tópico que define "onde estou": o sugerido pelo roadmap; sem ele, o da próxima ação. */
export const positionTopicOf = (view: ContinueView | undefined) => view?.suggestedTopic?.topicId ?? view?.nextAction.topicId
