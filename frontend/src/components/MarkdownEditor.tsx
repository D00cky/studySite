import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useT } from '../i18n'
import { EditorStatus } from './Field'
import { Markdown } from './Markdown'

interface Props {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: ReactNode
  rows?: number
  required?: boolean
  placeholder?: string
}

const TABS = [
  { key: 'write', label: 'common.editor.write' },
  { key: 'preview', label: 'common.editor.preview' },
] as const
type Tab = (typeof TABS)[number]['key']

/**
 * Campo de texto em Markdown com abas Escrever / Visualizar, no padrão tablist do APG:
 * só a aba ativa entra no Tab; setas, Home e End trocam e já selecionam a aba.
 */
export function MarkdownEditor({ label, value, onChange, hint, rows = 5, required, placeholder }: Props) {
  const t = useT()
  const id = useId()
  const [tab, setTab] = useState<Tab>('write')
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({})

  function select(next: Tab) {
    setTab(next)
    tabRefs.current[next]?.focus()
  }

  function onTabKey(e: KeyboardEvent) {
    const i = TABS.findIndex((x) => x.key === tab)
    const target =
      e.key === 'ArrowRight' ? TABS[(i + 1) % TABS.length]
      : e.key === 'ArrowLeft' ? TABS[(i - 1 + TABS.length) % TABS.length]
      : e.key === 'Home' ? TABS[0]
      : e.key === 'End' ? TABS[TABS.length - 1]
      : null
    if (!target) return
    e.preventDefault()
    select(target.key)
  }

  return (
    <div className="field md-editor">
      <label htmlFor={id}>{label}</label>
      <div className="editor-frame">
        <div className="editor-bar">
          <div role="tablist" aria-label={t('common.editor.mode')} className="md-tabs" onKeyDown={onTabKey}>
            {TABS.map((x) => (
              <button
                key={x.key}
                ref={(el) => {
                  tabRefs.current[x.key] = el
                }}
                type="button"
                role="tab"
                id={`${id}-tab-${x.key}`}
                aria-selected={tab === x.key}
                aria-controls={`${id}-${x.key}`}
                tabIndex={tab === x.key ? 0 : -1}
                onClick={() => setTab(x.key)}
              >
                {t(x.label)}
              </button>
            ))}
          </div>
          <span className="editor-lang" aria-hidden="true">
            markdown
          </span>
        </div>
        <div id={`${id}-write`} role="tabpanel" aria-labelledby={`${id}-tab-write`} hidden={tab !== 'write'}>
          <textarea
            id={id}
            rows={rows}
            required={required}
            placeholder={placeholder}
            value={value}
            aria-describedby={`${id}-hint`}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
        <div
          id={`${id}-preview`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-preview`}
          tabIndex={0}
          hidden={tab !== 'preview'}
          className="md-preview"
        >
          {value.trim() ? <Markdown text={value} /> : <p className="muted small">{t('common.editor.emptyPreview')}</p>}
        </div>
        <EditorStatus text={value} />
      </div>
      <p id={`${id}-hint`} className="hint">
        {hint ? <>{hint} </> : null}
        <span className="md-hint">{t('common.editor.markdownHint')}</span>
      </p>
    </div>
  )
}
