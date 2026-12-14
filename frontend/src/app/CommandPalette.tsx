import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { useContinue, useCourses, useLanguages, useProjects, useResourceSearch, useRoadmap } from '../api/queries'
import type { NextAction } from '../api/types'
import { InlineMarkdown } from '../components/Markdown'
import { useT } from '../i18n'
import { useLabels } from '../lib/labels'

type Kind = 'next' | 'topic' | 'project' | 'concept' | 'course' | 'resource'

interface Item {
  kind: Kind
  title: string
  detail: string
  go: () => void
  /** Abre fora do site (cursos e recursos): o nome acessível avisa. */
  external?: boolean
}

/** Para onde a próxima ação leva, no mesmo critério da home. */
function nextActionPath({ kind, topicId, refId }: NextAction): string {
  if (kind === 'respond_feedback') return refId ? `/revisoes/${refId}` : '/time'
  if (!topicId) return kind === 'restart_note' ? '/' : '/roadmap'
  return kind === 'continue_attempt' ? `/topicos/${topicId}#trabalho` : `/topicos/${topicId}`
}

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Paleta de comandos (Ctrl+K): busca tópicos, projetos, conceitos de linguagem e cursos localmente e recursos na API. */
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const t = useT()
  const labels = useLabels()
  const id = useId()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const q = useDeferredValue(query.trim())
  const { data: roadmap } = useRoadmap()
  const { data: projects } = useProjects()
  const { data: courses } = useCourses()
  const { data: languages } = useLanguages()
  const { data: resources } = useResourceSearch(q)
  const { data: next } = useContinue()
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => inputRef.current?.focus(), [])

  // Sem texto: sugestões. A próxima ação e os tópicos da etapa em que ela está.
  const suggestions = useMemo<Item[]>(() => {
    if (!next) return []
    const action: Item = {
      kind: 'next',
      title: next.nextAction.text,
      detail: '',
      go: () => navigate(nextActionPath(next.nextAction)),
    }
    const focusTopic = next.nextAction.topicId ?? next.suggestedTopic?.topicId
    const stageId = roadmap?.topics.find((t) => t.id === focusTopic)?.stage
    const stage = roadmap?.stages.find((s) => s.id === stageId)
    const topics = (roadmap?.topics ?? [])
      .filter((t) => stageId && t.stage === stageId)
      .slice(0, 8)
      .map<Item>((topic) => ({
        kind: 'topic',
        title: topic.title,
        detail: stage ? t('app.palette.currentStage', { stage: stage.title }) : '',
        go: () => navigate(`/topicos/${topic.id}`),
      }))
    return [action, ...topics]
  }, [next, roadmap, navigate, t])

  const results = useMemo<Item[]>(() => {
    if (q.length === 0) return []
    const needle = norm(q)
    const stageTitle = new Map(roadmap?.stages.map((s) => [s.id, s.title]))
    const topics = (roadmap?.topics ?? [])
      .filter((topic) => norm(`${topic.title} ${topic.id}`).includes(needle))
      .slice(0, 6)
      .map<Item>((topic) => ({
        kind: 'topic',
        title: topic.title,
        detail: stageTitle.get(topic.stage) ?? '',
        go: () => navigate(`/topicos/${topic.id}`),
      }))
    const projectItems = (projects ?? [])
      .filter((p) => norm(`${p.title} ${p.id}`).includes(needle))
      .slice(0, 4)
      .map<Item>((p) => ({
        kind: 'project',
        title: p.title,
        detail: labels.projectTrack[p.track === 'build' ? 'build' : 'lab'],
        go: () => navigate(`/projetos/${p.id}`),
      }))
    const conceptItems = (languages?.concepts ?? [])
      .filter((c) => norm(`${c.title} ${c.id}`).includes(needle))
      .slice(0, 4)
      .map<Item>((c) => ({
        kind: 'concept',
        title: c.title,
        detail: t('app.palette.conceptDetail'),
        go: () => navigate(`/linguagens/conceitos/${c.id}`),
      }))
    const openExternal = (url: string) => () => window.open(url, '_blank', 'noopener,noreferrer')
    const courseItems = (courses ?? [])
      .filter((c) => norm(`${c.title} ${c.institution} ${c.id}`).includes(needle))
      .slice(0, 4)
      .map<Item>((c) => ({
        kind: 'course',
        title: c.title,
        detail: c.institution,
        go: openExternal(c.url),
        external: true,
      }))
    const resourceItems = (q.length >= 2 ? (resources ?? []) : []).slice(0, 6).map<Item>((r) => ({
      kind: 'resource',
      title: r.title,
      detail: [r.author, r.section].filter(Boolean).join(' · '),
      go: openExternal(r.url),
      external: true,
    }))
    return [...topics, ...projectItems, ...conceptItems, ...courseItems, ...resourceItems]
  }, [q, roadmap, projects, languages, courses, resources, navigate, labels, t])

  const suggesting = q.length === 0
  const items = suggesting ? suggestions : results

  const selected = Math.min(active, Math.max(items.length - 1, 0))

  function choose(item: Item) {
    onClose()
    item.go()
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'ArrowDown' && items.length > 0) {
      e.preventDefault()
      setActive((selected + 1) % items.length)
    } else if (e.key === 'ArrowUp' && items.length > 0) {
      e.preventDefault()
      setActive((selected - 1 + items.length) % items.length)
    } else if (e.key === 'Enter' && items[selected]) {
      e.preventDefault()
      choose(items[selected])
    } else if (e.key === 'Tab') {
      e.preventDefault() // o foco fica no campo enquanto a paleta está aberta
    }
  }

  const optionId = (i: number) => `${id}-opcao-${i}`

  return (
    <div className="palette-backdrop" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        className="palette"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <h2 id={`${id}-titulo`} className="visually-hidden">
          {t('app.palette.title')}
        </h2>
        <div className="palette-input">
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label={t('app.palette.input')}
            aria-expanded={items.length > 0}
            aria-controls={`${id}-lista`}
            aria-autocomplete="list"
            aria-activedescendant={items.length > 0 ? optionId(selected) : undefined}
            placeholder={t('app.palette.placeholder')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <ul id={`${id}-lista`} role="listbox" aria-label={suggesting ? t('app.palette.suggestions') : t('app.palette.results')} className="palette-results">
          {items.map((item, i) => (
            <li
              key={`${item.kind}-${item.title}-${i}`}
              id={optionId(i)}
              role="option"
              aria-selected={i === selected}
              className="palette-option"
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(item)}
            >
              <span className={`palette-kind kind-${item.kind}`}>{t(`app.palette.kind.${item.kind}`)}</span>
              <span className="palette-title">
                {item.kind === 'next' ? <InlineMarkdown text={item.title} /> : item.title}
                {item.external && (
                  <>
                    {' '}
                    <span className="palette-external" aria-hidden="true">
                      ↗
                    </span>
                    <span className="visually-hidden">{t('common.newTab')}</span>
                  </>
                )}
              </span>
              {item.detail && <span className="palette-detail">{item.detail}</span>}
            </li>
          ))}
        </ul>
        {q.length > 0 && items.length === 0 && <p className="palette-empty">{t('app.palette.nothingFound', { query: q })}</p>}
        {suggesting && (
          <p className="palette-empty">
            {t.rich('app.palette.help', { up: <kbd>↑</kbd>, down: <kbd>↓</kbd>, enter: <kbd>Enter</kbd> })}
          </p>
        )}
      </div>
    </div>
  )
}
