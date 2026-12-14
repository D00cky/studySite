import type { ReactNode } from 'react'
import { useRoadmap } from '../api/queries'
import type { Stage } from '../api/types'
import { contentLang } from '../lib/translation'
import { useTopicTitles } from '../lib/useTopicTitles'

/** Envolve o texto em <span lang="pt-BR"> só quando ele caiu no fallback; senão vale o lang da página. */
function Lang({ lang, children }: { lang?: string; children: ReactNode }) {
  return lang ? <span lang={lang}>{children}</span> : <>{children}</>
}

/**
 * Título de um tópico pelo id, com os dados de useRoadmap: no idioma do conteúdo e marcado
 * lang="pt-BR" quando a tradução falta. Para um título dentro de uma frase (t.rich) ou de um
 * texto maior; num link que é só o título, prefira `lang={topicTitle.lang(id)}` no próprio link.
 */
export function TopicTitle({ id }: { id: string }) {
  const topicTitle = useTopicTitles()
  return <Lang lang={topicTitle.lang(id)}>{topicTitle(id)}</Lang>
}

/**
 * Título de etapa: pelo objeto (`stage`) ou pelo id (busca no roadmap). `text` troca o texto
 * mostrado (ex.: stageTitle(stage), sem o prefixo "Ramo: ") mantendo o lang do título.
 */
export function StageTitle({ stage, id, text }: { stage?: Stage; id?: string; text?: (stage: Stage) => string }) {
  const { data } = useRoadmap()
  const s = stage ?? data?.stages.find((x) => x.id === id)
  if (!s) return <>{id}</>
  return <Lang lang={contentLang(s.translation)('title')}>{text ? text(s) : s.title}</Lang>
}
