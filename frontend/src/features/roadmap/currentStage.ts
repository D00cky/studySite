import type { Stage, TopicProgress, TopicSummary } from '../../api/types'

/**
 * Etapa onde a pessoa está: a do tópico "Próximo" (/api/me/continue); sem sugestão
 * válida, a primeira etapa do tronco (por `order`) com algum tópico por demonstrar.
 * Com tudo demonstrado, não há etapa atual.
 */
export function currentStageId(
  stages: Stage[],
  topics: TopicSummary[],
  progress: Record<string, TopicProgress>,
  nextTopicId: string | undefined,
): string | undefined {
  const fromNext = topics.find((topic) => topic.id === nextTopicId)?.stage
  if (fromNext) return fromNext
  return [...stages]
    .sort((a, b) => a.order - b.order)
    .find(
      (s) => s.kind === 'core' && topics.some((topic) => topic.stage === s.id && progress[topic.id]?.status !== 'demonstrated'),
    )?.id
}
