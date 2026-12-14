import type { ProgressStatus } from '../../api/types'
import { StatusIcon } from '../../components/ProgressTag'
import { useT } from '../../i18n'
import { PROGRESS_TONE } from '../../lib/format'
import { useLabels } from '../../lib/labels'

/** Status em texto visível (ícone só reforça), com a cor do token --status-<id>-*. */
export function TopicStatus({ status }: { status: ProgressStatus }) {
  const labels = useLabels()
  return (
    <span className={`topic-status ${PROGRESS_TONE[status]}`}>
      <StatusIcon status={status} />
      {labels.progress[status]}
    </span>
  )
}

/** Marcador do tópico sugerido por /api/me/continue. */
export function NextMarker() {
  const t = useT()
  return <span className="next-marker">{t('roadmap.next')}</span>
}
