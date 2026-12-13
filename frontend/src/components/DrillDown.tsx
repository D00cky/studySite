import type { DeepDivePoint, KitItem, Resource } from '../api/types'
import { useT } from '../i18n'
import type { ContentLangOf } from '../lib/translation'
import { CopyButton } from './CopyButton'
import { InlineMarkdown } from './Markdown'

/**
 * Kit mínimo 80/20 em forma de script de terminal: o comando/conceito e, como
 * comentário, para que serve no dia a dia.
 */
const noFallback: ContentLangOf = () => undefined

/** `langOf` marca com lang="pt-BR" os campos que caíram no fallback da tradução. */
export function Kit({ items, compact = false, langOf = noFallback }: { items: KitItem[]; compact?: boolean; langOf?: ContentLangOf }) {
  const t = useT()
  if (items.length === 0) return null
  const id = compact ? 'kit-drawer' : 'kit-title'
  return (
    <section className={`terminal kit${compact ? ' kit-compact' : ''}`} aria-labelledby={id}>
      <div className="terminal-bar" aria-hidden="true">
        <span className="dot dot-red" />
        <span className="dot dot-yellow" />
        <span className="dot dot-green" />
        <span className="terminal-title">kit.sh</span>
      </div>
      <div className="terminal-body">
        {compact ? (
          <h3 id={id}>{t('common.kit.title')}</h3>
        ) : (
          <h2 id={id}>
            {t('common.kit.title')} <span className="kit-badge">20% → 80%</span>
          </h2>
        )}
        {!compact && (
          <p className="terminal-comment">{t('common.kit.intro')}</p>
        )}
        <ul className="kit-list">
          {items.map((k, i) => (
            <li key={k.term}>
              <span className="kit-term-row">
                <code className="kit-term" lang={langOf(`kit[${i}].term`)}>
                  {k.term}
                </code>
                <CopyButton text={k.term} label={t('common.copy.term', { term: k.term })} className="copy-inline" />
              </span>
              <span className="kit-use" lang={langOf(`kit[${i}].use`)}>
                <InlineMarkdown text={k.use} />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** Camada 2: aprofundamento para depois — mapeado, não escondido. */
export function DeepDive({
  points,
  resources,
  langOf = noFallback,
}: {
  points: DeepDivePoint[]
  resources: Resource[]
  langOf?: ContentLangOf
}) {
  const t = useT()
  if (points.length === 0) return null
  const byId = new Map(resources.map((r) => [r.id, r]))
  return (
    <details className="deep-dive">
      <summary>{t('common.deepDive.summary', { count: points.length })}</summary>
      <div className="details-body">
        <p className="hint">{t('common.deepDive.intro')}</p>
        <ul className="list-plain">
          {points.map((p, i) => {
            const r = p.resource ? byId.get(p.resource) : undefined
            return (
              <li key={p.title}>
                <strong lang={langOf(`deepDive[${i}].title`)}>{p.title}</strong>
                <div className="small">
                  <span className="muted">{t('common.deepDive.when')}</span>
                  <span lang={langOf(`deepDive[${i}].why`)}>
                    <InlineMarkdown text={p.why} />
                  </span>
                </div>
                {r && (
                  <div className="small">
                    <a href={r.url} target="_blank" rel="noopener noreferrer">
                      {r.title}
                      <span className="visually-hidden"> {t('common.newTab')}</span>
                    </a>{' '}
                    <span className="muted">— {r.author}</span>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </details>
  )
}
