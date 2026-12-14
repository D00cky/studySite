import { useMemo } from 'react'
import type { Policies } from '../api/types'
import { useLocale } from '../i18n'
import { lookup } from '../i18n/catalog'

type Level = Policies['selfAssessmentLevels'][number]
type Mode = Policies['weeklyModes'][number]

/** Texto de vocabulário de UI vindo da policy, com o `lang` do texto mostrado. */
export interface PolicyText<T> {
  value: T
  /** 'pt-BR' quando o id não está no catálogo do idioma e o texto da policy (pt-BR) aparece. */
  lang?: 'pt-BR'
}

/**
 * Níveis de autoavaliação e modos semanais são vocabulário de interface: em pt-BR vale o texto
 * da policy (content/policies.yaml, a fonte); nos outros idiomas, o catálogo por id
 * (topic.selfLevels.<nível>, home.weeklyModes.<id>). Id fora do catálogo: o texto da policy,
 * marcado lang="pt-BR". As policies ainda não têm overlay de tradução no backend.
 */
export function usePolicyText() {
  const { locale } = useLocale()
  return useMemo(() => {
    const fromCatalog = (prefix: string) => (field: string) => (locale === 'pt-BR' ? undefined : lookup(locale, `${prefix}.${field}`))
    return {
      level(l: Level): PolicyText<Level> {
        const get = fromCatalog(`topic.selfLevels.${l.level}`)
        const title = get('title')
        if (title === undefined) return { value: l, lang: locale === 'pt-BR' ? undefined : 'pt-BR' }
        return { value: { ...l, title, description: get('description') ?? '' } }
      },
      mode(m: Mode): PolicyText<Mode> {
        const get = fromCatalog(`home.weeklyModes.${m.id}`)
        const title = get('title')
        if (title === undefined) return { value: m, lang: locale === 'pt-BR' ? undefined : 'pt-BR' }
        return { value: { ...m, title, time: get('time') ?? m.time, description: get('description') ?? m.description } }
      },
    }
  }, [locale])
}
