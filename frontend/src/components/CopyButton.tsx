import { useEffect, useState } from 'react'
import { useT } from '../i18n'

/**
 * Copia um texto para a área de transferência e confirma por 2 s ("Copiado"). A troca do
 * aria-label nem sempre é lida com o foco parado no botão, então a confirmação também vai
 * para uma live region que já existe antes do clique.
 */
export function CopyButton({ text, label, className = '' }: { text: string; label?: string; className?: string }) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <>
      <button
        type="button"
        className={`copy-button ${className}`.trim()}
        data-copied={copied || undefined}
        aria-label={copied ? t('common.copy.done') : (label ?? t('common.copy.action'))}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            setCopied(true)
          } catch {
            // Sem permissão de clipboard (ex.: http sem localhost): o texto continua selecionável.
          }
        }}
      >
        {copied ? t('common.copy.doneVisible') : t('common.copy.action')}
      </button>
      <span role="status" className="visually-hidden">
        {copied ? t('common.copy.done') : ''}
      </span>
    </>
  )
}
