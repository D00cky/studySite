import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useConcept } from '../../api/queries'
import type { ConceptLanguageView, LanguageId } from '../../api/types'
import { CopyButton } from '../../components/CopyButton'
import { Select } from '../../components/Field'
import { InlineMarkdown, Markdown } from '../../components/Markdown'
import { ErrorMessage, Loading } from '../../components/Status'
import { TranslationNote } from '../../components/TranslationBadge'
import { useT } from '../../i18n'
import { contentLang, type ContentLangOf } from '../../lib/translation'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { LANGUAGE_IDS, parsePair } from './shared'
import { useMediaQuery } from '../../lib/useMediaQuery'

/**
 * /linguagens/conceitos/:id: o mecanismo, as perguntas e duas linguagens lado a lado
 * (?comparar=c,python). O código roda na máquina da pessoa; o progresso fica no tópico ligado.
 * Abaixo de 60rem as duas colunas viram abas (mesmo breakpoint do languages.css).
 */
export function ConceptComparePage() {
  const { conceptId = '' } = useParams()
  const { data, error, isPending } = useConcept(conceptId)
  const [params, setParams] = useSearchParams()
  const t = useT()
  const narrow = useMediaQuery('(max-width: 59.98rem)')
  useDocumentTitle(data?.title)
  const pair = parsePair(params.get('comparar'))

  if (isPending) return <Loading />
  if (error) {
    return (
      <div className="prose">
        <ErrorMessage error={error} />
        <p>
          <Link to="/linguagens">{t('languages.concept.back')}</Link>
        </p>
      </div>
    )
  }

  const langOf = contentLang(data.translation)
  const choose = (index: 0 | 1, lang: LanguageId) => {
    const next: [LanguageId, LanguageId] = [...pair]
    next[index] = lang
    setParams({ comparar: next.join(',') }, { replace: true, preventScrollReset: true })
  }
  const columns = pair.map((l) => data.languages.find((x) => x.lang === l)).filter((x): x is ConceptLanguageView => Boolean(x))

  return (
    <div className="concept-page">
      <nav className="breadcrumb" aria-label={t('languages.concept.breadcrumb')}>
        <ol>
          <li>
            <Link to="/linguagens">{t('languages.index.title')}</Link>
          </li>
          <li>
            <span aria-current="page" lang={langOf('title')}>
              {data.title}
            </span>
          </li>
        </ol>
      </nav>
      <div className="row topic-heading">
        <h1 lang={langOf('title')}>{data.title}</h1>
      </div>
      <TranslationNote translation={data.translation} />

      <div className="concept-intro">
        <section aria-labelledby="mecanismo-titulo" className="prose">
          <h2 id="mecanismo-titulo">{t('languages.concept.mechanism')}</h2>
          <div lang={langOf('mechanism')}>
            <Markdown text={data.mechanism} />
          </div>
        </section>

        <div className="stack concept-aside">
          <section aria-labelledby="pratica-titulo" className="panel concept-practice">
            <h2 id="pratica-titulo">{t('languages.concept.practice.title')}</h2>
            <p className="flush">
              {t('languages.concept.practice.in')}{' '}
              {data.topics.map((topic, i) => (
                <span key={topic.id}>
                  {i > 0 && ', '}
                  <Link to={`/topicos/${topic.id}`} lang={contentLang(topic.translation)('title')}>
                    {topic.title}
                  </Link>
                </span>
              ))}
            </p>
            <p className="small muted">{t('languages.concept.practice.body')}</p>
          </section>
          <p className="callout small concept-local">
            <InlineMarkdown text={t('languages.concept.local')} />
          </p>
        </div>
      </div>

      {data.compareQuestions.length > 0 && (
        <section aria-labelledby="perguntas-titulo" className="prose">
          <h2 id="perguntas-titulo">{t('languages.concept.questions')}</h2>
          <ul lang={langOf('compareQuestions')}>
            {data.compareQuestions.map((q) => (
              <li key={q}>
                <InlineMarkdown text={q} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="comparacao-titulo" className="concept-compare">
        <h2 id="comparacao-titulo">{t('languages.concept.compare')}</h2>
        <fieldset className="compare-picker">
          <legend>{t('languages.concept.picker.label')}</legend>
          {([0, 1] as const).map((index) => (
            <Select
              key={index}
              label={t(index === 0 ? 'languages.concept.picker.first' : 'languages.concept.picker.second')}
              value={pair[index]}
              onChange={(e) => choose(index, e.target.value as LanguageId)}
            >
              {LANGUAGE_IDS.map((l) => (
                // A linguagem da outra coluna fica indisponível: as duas colunas nunca repetem.
                <option key={l} value={l} disabled={l === pair[index === 0 ? 1 : 0]}>
                  {t(`languages.names.${l}`)}
                </option>
              ))}
            </Select>
          ))}
        </fieldset>
        {narrow ? (
          <CompareTabs columns={columns} langOf={langOf} />
        ) : (
          <div className="compare-grid">
            {columns.map((column) => (
              <LanguageColumn key={column.lang} column={column} langOf={langOf} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

/** Tela estreita: uma linguagem por vez, em abas (setas, Home e End trocam a aba). */
function CompareTabs({ columns, langOf }: { columns: ConceptLanguageView[]; langOf: ContentLangOf }) {
  const t = useT()
  const id = useId()
  const [active, setActive] = useState(0)
  const tabs = useRef<Array<HTMLButtonElement | null>>([])
  const current = Math.min(active, columns.length - 1)
  const select = (index: number) => {
    setActive(index)
    tabs.current[index]?.focus()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const last = columns.length - 1
    const next = { ArrowRight: current === last ? 0 : current + 1, ArrowLeft: current === 0 ? last : current - 1, Home: 0, End: last }[e.key]
    if (next === undefined) return
    e.preventDefault()
    select(next)
  }
  return (
    <>
      <div role="tablist" aria-label={t('languages.concept.tabs')} className="segmented compare-tabs" onKeyDown={onKeyDown}>
        {columns.map((column, i) => (
          <button
            key={column.lang}
            ref={(el) => {
              tabs.current[i] = el
            }}
            type="button"
            role="tab"
            id={`${id}-tab-${column.lang}`}
            aria-controls={`${id}-panel-${column.lang}`}
            aria-selected={i === current}
            tabIndex={i === current ? 0 : -1}
            onClick={() => setActive(i)}
          >
            {t(`languages.names.${column.lang}`)}
          </button>
        ))}
      </div>
      {columns.map((column, i) => (
        <div
          key={column.lang}
          role="tabpanel"
          id={`${id}-panel-${column.lang}`}
          aria-labelledby={`${id}-tab-${column.lang}`}
          hidden={i !== current}
        >
          {i === current && <LanguageColumn column={column} langOf={langOf} />}
        </div>
      ))}
    </>
  )
}

/** Maior sequência de crases do código, para a cerca do bloco ser sempre mais longa. */
function fenceFor(source: string) {
  const longest = Math.max(2, ...(source.match(/`+/g) ?? []).map((run) => run.length))
  return '`'.repeat(longest + 1)
}

function LanguageColumn({ column, langOf }: { column: ConceptLanguageView; langOf: ContentLangOf }) {
  const t = useT()
  const id = useId()
  const language = t(`languages.names.${column.lang}`)
  const fieldLang = (field: string) => langOf(`languages.${column.lang}.${field}`)
  return (
    <section aria-labelledby={`${id}-titulo`} className="panel compare-column">
      <h3 id={`${id}-titulo`} className="compare-column-title">
        {language}
      </h3>
      {column.notApplicable ? (
        <div className="stack">
          <p className="flush">
            <span className="tag">{t('languages.concept.notApplicable')}</span>
          </p>
          <p className="flush" lang={fieldLang('notApplicable')}>
            {column.notApplicable}
          </p>
        </div>
      ) : (
        <>
          {column.semantics && (
            <>
              <h4 className="compare-sub">{t('languages.concept.semantics')}</h4>
              <p lang={fieldLang('semantics')}>
                <InlineMarkdown text={column.semantics} />
              </p>
            </>
          )}
          {column.pitfall && (
            <>
              <h4 className="compare-sub">{t('languages.concept.pitfall')}</h4>
              <p className="callout callout-warning" lang={fieldLang('pitfall')}>
                <InlineMarkdown text={column.pitfall} />
              </p>
            </>
          )}
          {column.source !== undefined && (
            <figure className="compare-code" aria-label={t('languages.concept.code', { language, file: column.fileName ?? '' })}>
              <figcaption className="compare-file">{column.fileName}</figcaption>
              <Markdown
                text={`${fenceFor(column.source)}${column.lang}\n${column.source.replace(/\n$/, '')}\n${fenceFor(column.source)}`}
                copyLabel={t('languages.concept.copyCode', { language })}
                codeLabel={t('languages.concept.code', { language, file: column.fileName ?? '' })}
              />
            </figure>
          )}
          {column.run && (
            <>
              <h4 className="compare-sub">{t('languages.concept.run')}</h4>
              <div className="code-block">
                <div className="code-bar">
                  <span className="code-lang">shell</span>
                  <CopyButton text={column.run} label={t('languages.concept.copyRun', { language })} />
                </div>
                <pre tabIndex={0} role="region" aria-label={t('languages.concept.runIn', { language })}>
                  <code>{column.run}</code>
                </pre>
              </div>
            </>
          )}
          {column.expectedOutput !== undefined && (
            <figure className="compare-output" aria-label={t('languages.concept.outputIn', { language })}>
              <figcaption className="compare-sub">{t('languages.concept.output')}</figcaption>
              <pre className="terminal-output" tabIndex={0} role="region" aria-label={t('languages.concept.outputIn', { language })}>
                {column.expectedOutput.replace(/\n$/, '')}
              </pre>
            </figure>
          )}
        </>
      )}
    </section>
  )
}

