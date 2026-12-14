import { useDeferredValue, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useMe, useResources, useRoadmap, useSuggestResource } from '../../api/queries'
import { Select, TextArea, TextField } from '../../components/Field'
import { ResourceDetails } from '../../components/ResourceCard'
import { TranslationNotice } from '../../components/TranslationBadge'
import { useT } from '../../i18n'
import { useLabels } from '../../lib/labels'
import { ErrorMessage, Loading } from '../../components/Status'
import { summarizeTranslation } from '../../lib/translation'
import { useTopicTitles } from '../../lib/useTopicTitles'

export function ResourcesPage() {
  const [filters, setFilters] = useState({ q: '', topic: '', language: '', format: '', difficulty: '' })
  const q = useDeferredValue(filters.q)
  const { data, error, isPending } = useResources({ ...filters, q })
  const { data: roadmap } = useRoadmap()
  const topicTitle = useTopicTitles()
  const t = useT()
  const L = useLabels()
  const PAGE = 50
  const [visible, setVisible] = useState(PAGE)
  // Selos de tradução agrupados: um aviso no topo quando a maioria está no mesmo status.
  const summary = summarizeTranslation(data ?? [])
  const set = (key: keyof typeof filters) => (e: { target: { value: string } }) => {
    setFilters({ ...filters, [key]: e.target.value })
    setVisible(PAGE)
  }

  return (
    <div className="resources-page">
      <h1>{t('resources.title')}</h1>
      <p className="prose muted">{t('resources.intro')}</p>
      <SuggestForm />
      <div>
        <div>
          <div className="filters">
            <TextField label={t('resources.filters.search')} type="search" prefix="❯" placeholder={t('resources.filters.searchPlaceholder')} value={filters.q} onChange={set('q')} />
            <Select label={t('resources.filters.topic')} value={filters.topic} onChange={set('topic')}>
              <option value="">{t('resources.filters.all')}</option>
              {roadmap?.topics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.title}
                </option>
              ))}
            </Select>
            <Select label={t('resources.filters.language')} value={filters.language} onChange={set('language')}>
              <option value="">{t('resources.filters.all')}</option>
              <option value="pt-BR">{L.language['pt-BR']}</option>
              <option value="en">{L.language.en}</option>
            </Select>
            <Select label={t('resources.filters.format')} value={filters.format} onChange={set('format')}>
              <option value="">{t('resources.filters.all')}</option>
              {Object.entries(L.format).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
            <Select label={t('resources.filters.difficulty')} value={filters.difficulty} onChange={set('difficulty')}>
              <option value="">{t('resources.filters.allFem')}</option>
              {Object.entries(L.difficulty).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </div>
          {isPending && <Loading variant="cards" count={6} />}
          <ErrorMessage error={error} />
          {data && (
            <>
              <p role="status" className="muted small">
                {t('resources.count', { count: data.length })}
              </p>
              <TranslationNotice status={summary.notice} />
              <ul className="list-plain">
                {data.slice(0, visible).map((r) => (
                  <li key={r.id}>
                    <ResourceDetails resource={r} showTranslationBadge={summary.badgeFor(r.translation)} />
                    <p className="small resource-topics">
                      <span className="muted">{t('resources.topics')}</span>{' '}
                      {r.topics.map((id, i) => (
                        <span key={id}>
                          {i > 0 && ', '}
                          <Link to={`/topicos/${id}`}>{topicTitle(id)}</Link>
                        </span>
                      ))}
                      {r.priority === 'core' && <span className="tag">{t('resources.core')}</span>}
                    </p>
                  </li>
                ))}
              </ul>
              {data.length > visible && (
                <p className="resources-more">
                  <button type="button" className="button-secondary" onClick={() => setVisible(visible + PAGE)}>
                    {t('resources.more', { next: Math.min(PAGE, data.length - visible), remaining: data.length - visible })}
                  </button>
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function SuggestForm() {
  const { data: me } = useMe()
  const { data: roadmap } = useRoadmap()
  const group = me?.groups[0]
  const t = useT()
  const suggest = useSuggestResource(group?.id ?? '')
  const empty = { title: '', url: '', topic: '', rationale: '' }
  const [form, setForm] = useState(empty)

  if (!group) {
    return (
      <p className="muted small">
        {t.rich('resources.suggest.needGroup', { team: <Link to="/time">{t('resources.suggest.team')}</Link> })}
      </p>
    )
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    suggest.mutate(
      { title: form.title, url: form.url, topicIds: form.topic ? [form.topic] : [], ...(form.rationale ? { rationale: form.rationale } : {}) },
      { onSuccess: () => setForm(empty) },
    )
  }

  return (
    <details>
      <summary>{t('resources.suggest.summary')}</summary>
    <form onSubmit={submit} className="stack details-body" aria-label={t('resources.suggest.form')}>
      <p className="hint">{t('resources.suggest.hint', { group: group.name })}</p>
      <TextField label={t('resources.suggest.title')} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <TextField label={t('resources.suggest.link')} type="url" required value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
      <Select label={t('resources.suggest.topic')} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })}>
        <option value="">{t('resources.suggest.none')}</option>
        {roadmap?.topics.map((topic) => (
          <option key={topic.id} value={topic.id}>
            {topic.title}
          </option>
        ))}
      </Select>
      <TextArea label={t('resources.suggest.why')} placeholder={t('resources.suggest.whyPlaceholder')} rows={3} value={form.rationale} onChange={(e) => setForm({ ...form, rationale: e.target.value })} />
      <ErrorMessage error={suggest.error} />
      <button type="submit" disabled={suggest.isPending}>
        {t('resources.suggest.send')}
      </button>
      {suggest.isSuccess && <p className="success small">{t('resources.suggest.sent')}</p>}
    </form>
    </details>
  )
}
