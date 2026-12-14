import type { Resource } from '../api/types'
import { useT } from '../i18n'
import { useDates } from '../lib/format'
import { useLabels } from '../lib/labels'
import { contentLang } from '../lib/translation'
import { TranslationBadge } from './TranslationBadge'

export function VerificationNote({ resource }: { resource: Resource }) {
  const t = useT()
  const fmt = useDates()
  const v = resource.verification
  return v.status === 'verified' ? (
    <p className="muted small flush">
      {t('common.resource.verifiedOn', { date: fmt.date(v.checkedOn) })}
      {v.note && <> — {v.note}</>}
    </p>
  ) : (
    <p className="small flush">
      <span className="tag tag-warning">{t('common.resource.pending')}</span> {v.note}
    </p>
  )
}

interface ResourceDetailsProps {
  resource: Resource
  /** Chamado ao clicar no link (registra a abertura). */
  onOpen?: () => void
  /** A abertura deste recurso já foi registrada. */
  opened?: boolean
  /** Mostrar o selo de tradução do `why` (falso quando a lista já tem um aviso único). */
  showTranslationBadge?: boolean
}

/** Dados de um recurso: o que é, por que usar, onde ler e se o link foi verificado. */
export function ResourceDetails({ resource, onOpen, opened = false, showTranslationBadge = true }: ResourceDetailsProps) {
  const t = useT()
  const labels = useLabels()
  return (
    <div className="stack resource-details">
      <div>
        <strong>{resource.title}</strong>
        <div className="muted small">
          {[
            resource.author,
            labels.format[resource.format],
            labels.language[resource.language],
            labels.difficulty[resource.difficulty],
            labels.access[resource.access],
          ].join(' · ')}
        </div>
      </div>
      {/* O único texto nosso num recurso é o why; o selo descreve só ele. */}
      <p className="flush resource-why">
        <span lang={contentLang(resource.translation)('why')}>{resource.why}</span>{' '}
        {showTranslationBadge && <TranslationBadge translation={resource.translation} />}
      </p>
      {resource.section && (
        <p className="small flush">
          <span className="muted">{t('common.resource.whereToRead')}</span> {resource.section}
        </p>
      )}
      <VerificationNote resource={resource} />
      <p className="flush">
        {/* O título no nome acessível diferencia os vários "Abrir recurso" da página. */}
        <a href={resource.url} target="_blank" rel="noopener noreferrer" onClick={onOpen}>
          {t('common.resource.open')}
          <span className="visually-hidden">{t('common.resource.openNamed', { title: resource.title })}</span>
        </a>
      </p>
      {onOpen && (
        // Região viva sempre presente, para o leitor de tela anunciar quando o texto chegar.
        <p role="status" className="small muted">
          {opened ? t('common.resource.opened') : ''}
        </p>
      )}
    </div>
  )
}
