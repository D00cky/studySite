import { useEffect, useId, useRef, useState } from 'react'
import { LOCALE_NAMES, LOCALES, useLocale, useT } from '../i18n'

/**
 * Seletor de idioma do cabeçalho: um botão que abre a lista de idiomas (padrão disclosure).
 * Cada idioma aparece escrito no próprio idioma e marcado com `lang`, para o leitor de tela
 * pronunciar certo. O nome acessível do botão ("Idioma: Português") contém o texto visível.
 */
export function LanguageSwitch() {
  const t = useT()
  const { locale, setLocale } = useLocale()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const listId = useId()

  // Clique fora fecha, sem roubar o foco de onde a pessoa clicou.
  useEffect(() => {
    if (!open) return
    function onPointerDown(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  /** Fecha a lista; o foco volta ao botão só quando a ação veio do teclado (Esc, Enter, Espaço). */
  function close(returnFocus: boolean) {
    setOpen(false)
    if (returnFocus) trigger.current?.focus()
  }

  return (
    <div
      className="language-switch"
      ref={root}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation()
          close(true)
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="button-quiet language-trigger"
        aria-label={t('app.language.label', { name: LOCALE_NAMES[locale] })}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
      >
        <GlobeIcon />
        <span lang={locale}>{LOCALE_NAMES[locale]}</span>
      </button>
      {open && (
        <ul id={listId} className="language-options" aria-label={t('app.language.options')}>
          {LOCALES.map((l) => (
            <li key={l}>
              <button
                type="button"
                lang={l}
                aria-pressed={l === locale}
                onClick={(e) => {
                  setLocale(l)
                  // detail 0 = clique gerado por Enter/Espaço; com o mouse o foco fica onde está.
                  close(e.detail === 0)
                }}
              >
                <span className="language-check" aria-hidden="true">
                  {l === locale ? '✓' : ''}
                </span>
                {LOCALE_NAMES[l]}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Globo decorativo antes do nome do idioma (o nome acessível vem do aria-label). */
function GlobeIcon() {
  return (
    <svg className="language-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.3">
        <circle cx="8" cy="8" r="6.2" />
        <path d="M1.8 8h12.4M8 1.8c-1.9 2-1.9 10.4 0 12.4M8 1.8c1.9 2 1.9 10.4 0 12.4" />
      </g>
    </svg>
  )
}
