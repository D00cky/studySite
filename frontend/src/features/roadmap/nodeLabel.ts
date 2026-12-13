import type { ProgressStatus } from '../../api/types'
import { useT } from '../../i18n'
import { useLabels } from '../../lib/labels'

/** Nome acessível de um nó de tópico (Trilha e Grafo): título, estado, "lição planejada" e "Próximo". */
export function useNodeLabel() {
  const t = useT()
  const labels = useLabels()
  return (topic: { title: string; status: string }, status: ProgressStatus, isNext: boolean) =>
    [
      t('roadmap.nodeLabel', { topic: topic.title, status: labels.progress[status] }),
      topic.status === 'planned' ? t('roadmap.nodePlanned') : '',
      isNext ? t('roadmap.next') : '',
    ]
      .filter(Boolean)
      .join(', ')
}
