import { useEffect } from 'react'

const SITE = 'StudySite'

/** "Roadmap" → "Roadmap · StudySite"; sem nome, só o nome do site. */
export const documentTitle = (page?: string) => (page ? `${page} · ${SITE}` : SITE)

/**
 * Título da aba com o nome real do que a página mostra (tópico, projeto…), assim que
 * os dados chegam. Até lá vale o título genérico da rota, definido em RouteEffects.
 */
export function useDocumentTitle(page?: string) {
  useEffect(() => {
    if (page) document.title = documentTitle(page)
  }, [page])
}
