import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { useTopicPage } from '../../api/queries'
import type { TopicProgress } from '../../api/types'
import { Kit } from '../../components/DrillDown'
import { InlineMarkdown } from '../../components/Markdown'
import { ProgressTag } from '../../components/ProgressTag'
import { ErrorMessage, Loading } from '../../components/Status'
import { useT } from '../../i18n'
import { contentLang } from '../../lib/translation'

interface Props {
  topicId: string
  /** Título já conhecido pelo roadmap: nomeia o diálogo antes da lição carregar. */
  title: string
  progress?: TopicProgress
  /** Elemento que abriu o painel; recebe o foco de volta ao fechar. */
  returnFocusTo?: HTMLElement | null
  onClose: () => void
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'

/**
 * Painel lateral modal com o resumo do tópico, como o roadmap.sh.
 * Vai para o <body> por portal: assim o resto da página fica `inert` enquanto ele está
 * aberto. Tab e Shift+Tab ciclam dentro dele; Esc ou "Fechar" fecham e o foco volta ao
 * tópico que o abriu. "Abrir lição" fica num rodapé fixo, visível sem rolar.
 */
export function TopicDrawer({ topicId, title, progress, returnFocusTo, onClose }: Props) {
  const t = useT()
  const { data, error, isPending } = useTopicPage(topicId)
  const dialogRef = useRef<HTMLElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  const returnRef = useRef(returnFocusTo)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  // Fundo inerte enquanto aberto; ao fechar, tira o inert e só então devolve o foco.
  useEffect(() => {
    const host = dialogRef.current?.parentElement
    const siblings = Array.from(document.body.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el !== host && !el.hasAttribute('inert'),
    )
    siblings.forEach((el) => el.setAttribute('inert', ''))
    closeRef.current?.focus()
    const returnTo = returnRef.current
    return () => {
      siblings.forEach((el) => el.removeAttribute('inert'))
      returnTo?.focus()
    }
  }, [])

  // Esc fecha; Tab e Shift+Tab ficam presos no painel (vale também se o foco escapar).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab' || !dialogRef.current) return
      const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (items.length === 0) return
      const first = items[0]!
      const last = items.at(-1)!
      const active = document.activeElement
      const inside = dialogRef.current.contains(active)
      if (e.shiftKey && (active === first || !inside)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (active === last || !inside)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const titleId = `drawer-title-${topicId}`
  const section = data?.stage.sections?.find((s) => s.id === data.topic.section)
  return createPortal(
    <div className="drawer-layer">
      <div className="drawer-backdrop" onClick={onClose} aria-hidden="true" />
      <aside ref={dialogRef} className="drawer" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="drawer-head">
          <button ref={closeRef} type="button" className="button-quiet" onClick={onClose}>
            {t('roadmap.drawer.close')} <span className="visually-hidden">{t('roadmap.drawer.closeHidden')}</span>
          </button>
        </div>
        <div className="drawer-body stack">
          {data && (
            <p className="eyebrow">
              {data.stage.kind === 'core' ? t('roadmap.drawer.stage', { order: data.stage.order }) : ''}
              {data.stage.title}
            </p>
          )}
          {section && (
            <p className="drawer-section">
              {t.rich('roadmap.drawer.section', {
                section: (
                  <span lang={contentLang(data?.stage.translation)(`sections[${section.id}].title`)}>{section.title}</span>
                ),
              })}
            </p>
          )}
          <h2 id={titleId} className="drawer-title">
            {data?.topic.title ?? title}
          </h2>
          {isPending && <Loading />}
          <ErrorMessage error={error} />
          {data && (
            <>
              <div className="row">
                {progress && <ProgressTag status={progress.status} />}
                {data.topic.status === 'planned' ? (
                  <span className="tag">{t('roadmap.plannedLesson')}</span>
                ) : (
                  <span className="tag tag-success">{t('roadmap.drawer.completeLesson')}</span>
                )}
                {data.videos.length > 0 && (
                  <span className="tag">{t('roadmap.drawer.videos', { count: data.videos.length })}</span>
                )}
              </div>
              <p className="drawer-objective">{data.topic.objective}</p>
              <p className="small">
                <strong>{t('roadmap.drawer.whyItMatters')}</strong> <InlineMarkdown text={data.topic.whyItMatters} />
              </p>
              <Kit items={data.topic.kit} compact />
              {data.prerequisites.length > 0 && (
                <div>
                  <p className="eyebrow">{t('roadmap.drawer.prerequisites')}</p>
                  <ul className="chip-list">
                    {data.prerequisites.map((p) => (
                      <li key={p.id}>
                        <Link to={`/topicos/${p.id}`} className="chip">
                          {p.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {data.startResource && (
                <div>
                  <p className="eyebrow">{t('roadmap.drawer.startWith')}</p>
                  <p className="small drawer-start">
                    {data.startResource.title} <span className="muted">— {data.startResource.author}</span>
                  </p>
                </div>
              )}
            </>
          )}
        </div>
        <div className="drawer-foot">
          <Link to={`/topicos/${topicId}`} className="button button-block">
            {t('roadmap.drawer.openLesson')}
          </Link>
        </div>
      </aside>
    </div>,
    document.body,
  )
}
