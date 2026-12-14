import { Link, useParams } from 'react-router'
import { useLanguages, useMyProgress } from '../../api/queries'
import { ProgressTag } from '../../components/ProgressTag'
import { InlineMarkdown } from '../../components/Markdown'
import { EmptyState, ErrorMessage, Loading } from '../../components/Status'
import { TranslationBadge, TranslationNotice } from '../../components/TranslationBadge'
import { useT } from '../../i18n'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { useTopicTitles } from '../../lib/useTopicTitles'
import { contentLang, summarizeTranslation } from '../../lib/translation'
import { compareHref, isLanguageId, mostAdvanced, partnerOf } from './shared'

/**
 * /linguagens/:lang: a ordem sugerida dos conceitos e a toolchain dos exemplos. Cada conceito
 * mostra o estado do tópico ligado mais avançado: o progresso continua sendo por tópico.
 */
export function LanguageTrackPage() {
  const { lang = '' } = useParams()
  const { data, error, isPending } = useLanguages()
  const t = useT()
  const { data: progress } = useMyProgress()
  const topicTitle = useTopicTitles()
  const track = isLanguageId(lang) ? data?.tracks.find((tr) => tr.id === lang) : undefined
  useDocumentTitle(track?.title)
  if (isPending) return <Loading />
  if (error) return <ErrorMessage error={error} />
  if (!track || !isLanguageId(lang)) {
    return (
      <EmptyState title={t('languages.track.notFound')} action={{ to: '/linguagens', label: t('languages.track.all') }}>
        {t('languages.track.notFoundBody', { lang })}
      </EmptyState>
    )
  }
  const titles = new Map(data.concepts.map((c) => [c.id, c]))
  const langOf = contentLang(track.translation)
  // Selos agrupados: a trilha e os conceitos dela, um aviso só quando a maioria tem o mesmo status.
  const summary = summarizeTranslation([track, ...track.concepts.map((id) => ({ translation: titles.get(id)?.translation }))])
  return (
    <div className="prose">
      <p className="muted small">
        <Link to="/linguagens">{t('languages.track.back')}</Link>
      </p>
      <p className="eyebrow">{t('languages.track.eyebrow')}</p>
      <div className="row project-heading">
        <h1 lang={langOf('title')}>{track.title}</h1>
        {summary.badgeFor(track.translation) && <TranslationBadge translation={track.translation} />}
      </div>
      <TranslationNotice status={summary.notice} messages="languages.notice" />
      <section aria-labelledby="toolchain-title" className="callout track-toolchain">
        <h2 id="toolchain-title">
          {t('languages.track.toolchain')}
        </h2>
        <p className="flush" lang={langOf('toolchain')}>
          <InlineMarkdown text={track.toolchain} />
        </p>
      </section>
      <h2 id="ordem-titulo">{t('languages.track.order')}</h2>
      <p className="muted">{t('languages.track.orderIntro', { other: t(`languages.names.${partnerOf(lang)}`) })}</p>
      <ol aria-labelledby="ordem-titulo" className="track-order">
        {track.concepts.map((id) => {
          const c = titles.get(id)
          // Sem o progresso carregado não há o que mostrar (evita um "Não iniciado" falso piscando).
          const linked = progress ? mostAdvanced(c?.topics ?? [], progress) : undefined
          return (
            <li key={id}>
              <Link to={compareHref(id, lang)} lang={contentLang(c?.translation)('title')}>
                {c?.title ?? id}
              </Link>{' '}
              {summary.badgeFor(c?.translation) && <TranslationBadge translation={c?.translation} />}
              {linked && (
                <span className="track-concept-progress">
                  <span className="small muted">{t('languages.track.progressIn', { topic: topicTitle(linked.topicId) })}</span>
                  <ProgressTag status={linked.status} />
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

