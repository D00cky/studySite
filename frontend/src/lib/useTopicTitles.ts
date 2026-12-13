import { useMemo } from 'react'
import { useRoadmap } from '../api/queries'
import { contentLang } from './translation'

export interface TopicTitles {
  /** Título do tópico (no idioma do conteúdo), ou o próprio id enquanto o roadmap carrega. */
  (id?: string): string
  /** 'pt-BR' quando o título caiu no fallback (vai no `lang` do elemento que o mostra). */
  lang: (id?: string) => 'pt-BR' | undefined
}

/** Mapa id → título dos tópicos, para mostrar nomes em vez de IDs. */
export function useTopicTitles(): TopicTitles {
  const { data } = useRoadmap()
  return useMemo(() => {
    const topics = new Map(data?.topics.map((t) => [t.id, t]))
    const title = (id?: string) => (id ? (topics.get(id)?.title ?? id) : '')
    const lang = (id?: string) => (id ? contentLang(topics.get(id)?.translation)('title') : undefined)
    return Object.assign(title, { lang })
  }, [data])
}
