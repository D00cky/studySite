import { useCallback, useEffect, useState } from 'react'

export type Theme = 'dark' | 'light'
const KEY = 'studysite-theme'

/** Tema do sistema (prefers-color-scheme); claro quando o navegador não informa. */
function systemTheme(): Theme {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Preferência salva do leitor; sem ela, segue o sistema. localStorage pode falhar (modo privado). */
export function storedTheme(): Theme {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(KEY)
  } catch {
    // sem acesso ao armazenamento: vale o sistema
  }
  return saved === 'light' || saved === 'dark' ? saved : systemTheme()
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(storedTheme)
  useEffect(() => applyTheme(theme), [theme])
  const toggle = useCallback(() => {
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark'
      try {
        localStorage.setItem(KEY, next)
      } catch {
        // sem persistência: vale só para esta visita
      }
      return next
    })
  }, [])
  return { theme, toggle }
}
