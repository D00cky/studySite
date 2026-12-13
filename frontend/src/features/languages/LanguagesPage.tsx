import { Link } from 'react-router'
import { useLanguages } from '../../api/queries'
import type { ConceptSummary, Translation } from '../../api/types'
import { InlineMarkdown } from '../../components/Markdown'
import { EmptyState, ErrorMessage, Loading } from '../../components/Status'
import { TranslationBadge, TranslationNotice } from '../../components/TranslationBadge'
import { useT } from '../../i18n'
import { contentLang, summarizeTranslation } from '../../lib/translation'
import { compareHref, LANGUAGE_IDS } from './shared'

/** /linguagens: matriz conceito × linguagem e as trilhas de cada linguagem. */
export function LanguagesPage() {
  const { data, error, isPending } = useLanguages()
  const t = useT()
  // Maioria dos itens com o mesmo selo (ex.: tudo rascunho em en): um aviso só; selo só em quem foge dela.
  const summary = summarizeTranslation(data ? [...data.concepts, ...data.tracks] : [])
  const badge = (translation?: Translation) => (summary.badgeFor(translation) ? <TranslationBadge translation={translation} /> : null)
  return (
    <>
      <header className="page-hero prose">
        <h1>{t('languages.index.title')}</h1>
        <p>{t('languages.index.intro')}</p>
        <TranslationNotice status={summary.notice} messages="languages.notice" />
      </header>
      {isPending && <Loading variant="lines" count={6} />}
      <ErrorMessage error={error} />
      {data && data.concepts.length === 0 && (
        <EmptyState title={t('languages.index.empty')} action={{ to: '/roadmap', label: t('languages.index.emptyAction') }}>
          {t('languages.index.emptyBody')}
        </EmptyState>
      )}
      {data && data.concepts.length > 0 && (
        <>
          <section aria-labelledby="matriz-titulo" className="language-matrix-section">
            <h2 id="matriz-titulo">{t('languages.index.matrix.title')}</h2>
            <div className="table-scroll" tabIndex={0} role="region" aria-label={t('languages.index.matrix.scroll')}>
              <table className="language-matrix">
                <caption className="visually-hidden">{t('languages.index.matrix.caption')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('languages.index.matrix.concept')}</th>
                    {LANGUAGE_IDS.map((l) => (
                      <th key={l} scope="col">
                        <Link to={`/linguagens/${l}`}>{t(`languages.names.${l}`)}</Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.concepts.map((c) => (
                    <tr key={c.id}>
                      <th scope="row">
                        <Link to={compareHref(c.id)} lang={contentLang(c.translation)('title')}>
                          {c.title}
                        </Link>{' '}
                        {badge(c.translation)}
                      </th>
                      {LANGUAGE_IDS.map((l) => {
                        const language = t(`languages.names.${l}`)
                        return (
                          <td key={l}>
                            {c.availableIn.includes(l) ? (
                              <Link
                                to={compareHref(c.id, l)}
                                className="matrix-cell matrix-yes"
                                aria-label={t('languages.index.matrix.exampleIn', { language, concept: c.title })}
                              >
                                ✓
                              </Link>
                            ) : (
                              // Célula curta (—); o nome acessível e o title trazem o motivo, repetido na nota abaixo da tabela.
                              <NotApplicableCell language={language} reason={c.notApplicable[l]} lang={contentLang(c.translation)(`languages.${l}.notApplicable`)} />
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small muted matrix-legend">{t('languages.index.matrix.legend')}</p>
            <NotApplicableNotes concepts={data.concepts} />
          </section>

          <section aria-labelledby="trilhas-titulo">
            <h2 id="trilhas-titulo">{t('languages.index.tracks.title')}</h2>
            <p className="muted prose">{t('languages.index.tracks.intro')}</p>
            <ul className="card-grid">
              {data.tracks.map((track) => {
                const langOf = contentLang(track.translation)
                return (
                  <li key={track.id}>
                    <article className="panel track-card">
                      <h3 className="track-card-title">
                        <Link to={`/linguagens/${track.id}`}>{track.title}</Link>
                      </h3>
                      <p className="small" lang={langOf('toolchain')}>
                        <InlineMarkdown text={track.toolchain} />
                      </p>
                      <p className="small muted flush">
                        {t('languages.index.tracks.count', { count: track.concepts.length })}{' '}
                        {badge(track.translation)}
                      </p>
                    </article>
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      )}
    </>
  )
}


function NotApplicableCell({ language, reason, lang }: { language: string; reason?: string; lang?: string }) {
  const t = useT()
  if (!reason) {
    return (
      <span className="matrix-cell matrix-no">
        <span aria-hidden="true">—</span>
        <span className="visually-hidden">{t('languages.index.matrix.notApplicableIn', { language })}</span>
      </span>
    )
  }
  return (
    <span className="matrix-cell matrix-no" title={reason}>
      <span aria-hidden="true">—</span>
      <span className="visually-hidden">
        {t.rich('languages.index.matrix.notApplicableReason', { language, reason: <span lang={lang}>{reason}</span> })}
      </span>
    </span>
  )
}

/** Motivos visíveis do "não se aplica" (o title da célula não aparece no toque nem no teclado). */
function NotApplicableNotes({ concepts }: { concepts: ConceptSummary[] }) {
  const t = useT()
  const notes = concepts.flatMap((c) =>
    LANGUAGE_IDS.flatMap((l) => {
      const reason = c.notApplicable[l]
      return reason ? [{ concept: c, lang: l, reason }] : []
    }),
  )
  if (notes.length === 0) return null
  return (
    <>
      <h3 id="nao-se-aplica-titulo" className="matrix-notes-title">
        {t('languages.index.matrix.notesTitle')}
      </h3>
      <ul aria-labelledby="nao-se-aplica-titulo" className="small matrix-notes">
        {notes.map(({ concept, lang, reason }) => {
          const langOf = contentLang(concept.translation)
          return (
            <li key={`${concept.id}-${lang}`}>
              <strong lang={langOf('title')}>{concept.title}</strong> — 
              {t.rich('languages.index.matrix.note', {
                language: t(`languages.names.${lang}`),
                reason: <span lang={langOf(`languages.${lang}.notApplicable`)}>{reason}</span>,
              })}
            </li>
          )
        })}
      </ul>
    </>
  )
}
