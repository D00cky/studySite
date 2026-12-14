import { useEffect, useLayoutEffect, useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation, useMatches } from 'react-router'
import { useT } from '../i18n'
import { documentTitle } from '../lib/useDocumentTitle'

/** Metadados de rota usados pelo shell: o nome da página vira o título da aba. */
export interface RouteHandle {
  /** Chave de mensagem (ex.: "app.routes.roadmap"), traduzida no idioma da interface. */
  title: string
}

/**
 * Efeitos de navegação comuns a todas as rotas: título da aba, foco no conteúdo
 * principal a cada troca de página (leitores de tela anunciam a nova página) e
 * rolagem de volta ao topo.
 */
export function RouteEffects() {
  const t = useT()
  const matches = useMatches()
  const { pathname, hash } = useLocation()
  const previous = useRef(pathname)

  const title = [...matches].reverse().find((m) => (m.handle as RouteHandle | undefined)?.title)?.handle as
    | RouteHandle
    | undefined

  // Layout effect: roda antes dos efeitos das páginas, então o nome real definido por
  // useDocumentTitle (mesmo com dados em cache, no mesmo commit) não é sobrescrito.
  // Troca de idioma também refaz o título (t muda com o idioma).
  useLayoutEffect(() => {
    document.title = documentTitle(title ? t(title.title) : undefined)
  }, [title, t])

  useEffect(() => {
    // Na primeira carga o foco fica onde o navegador deixou (o link "Pular para o conteúdo" continua útil).
    if (previous.current === pathname) return
    previous.current = pathname
    // Com âncora (#trabalho), a página de destino decide onde fica o foco.
    if (hash) return
    document.getElementById('conteudo')?.focus({ preventScroll: true })
  }, [pathname, hash])

  return (
    <>
      <ScrollRestoration />
      <Outlet />
    </>
  )
}
