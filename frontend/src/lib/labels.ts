import { useContext } from 'react'
import type { Attempt, Course, Resource, ReviewStatus, Role, SessionRoleId, Stage, Verdict, Visibility } from '../api/types'
import type { ProgressStatus } from '../api/types'
import { catalogs, flatten, type Messages } from '../i18n/catalog'
import { I18nContext } from '../i18n/context'
import { DEFAULT_LOCALE, type Locale } from '../i18n/locales'

/** Mapa id → rótulo de um bloco de common.json, com fallback campo a campo no pt-BR. */
function block<K extends string>(locale: Locale, name: string): Record<K, string> {
  const base = flatten(catalogs[DEFAULT_LOCALE].common?.[name] as Messages | undefined)
  const own = locale === DEFAULT_LOCALE ? {} : flatten(catalogs[locale].common?.[name] as Messages | undefined)
  return { ...base, ...own } as Record<K, string>
}

function build(locale: Locale) {
  return {
    /** Estado de progresso de um tópico. */
    progress: block<ProgressStatus>(locale, 'progress'),
    /** Status da revisão do ponto de vista de quem revisa. */
    reviewStatus: block<ReviewStatus>(locale, 'reviewStatus'),
    /** Status do pedido do ponto de vista de quem pediu a revisão. */
    requestStatus: block<ReviewStatus>(locale, 'requestStatus'),
    verdict: block<Verdict>(locale, 'verdict'),
    /** Tipo de etapa do roadmap: tronco comum (obrigatório) ou ramo (opcional). */
    stageKind: block<Stage['kind']>(locale, 'stageKind'),
    /** Time dos ramos de cyber; o texto vai sempre na tag, a cor só reforça. */
    team: block<NonNullable<Stage['team']>>(locale, 'team'),
    role: block<Role>(locale, 'role'),
    sessionRole: block<SessionRoleId>(locale, 'sessionRole'),
    format: block<Resource['format']>(locale, 'format'),
    difficulty: block<Resource['difficulty']>(locale, 'difficulty'),
    access: block<Resource['access']>(locale, 'access'),
    /** Idioma de cursos e recursos (nome no idioma da interface). */
    language: block<Course['language']>(locale, 'language'),
    /** Como se segue um curso de graça; "audit" sempre lembra de conferir as condições. */
    courseAccess: block<Course['access']>(locale, 'courseAccess'),
    certificate: block<NonNullable<Course['certificate']>>(locale, 'certificate'),
    /** Plataformas dos cursos (ids de content/courses.yaml); id desconhecido aparece como veio. */
    platform: block<string>(locale, 'platform'),
    attempt: block<Attempt['status']>(locale, 'attempt'),
    visibility: block<Visibility>(locale, 'visibility'),
    projectTrack: block<'lab' | 'build'>(locale, 'projectTrack'),
  }
}

export type Labels = ReturnType<typeof build>

const cache = new Map<Locale, Labels>()

/** Rótulos de enums da API no idioma pedido (fora de componentes, ex.: funções puras e testes). */
export function labelsFor(locale: Locale): Labels {
  let labels = cache.get(locale)
  if (!labels) cache.set(locale, (labels = build(locale)))
  return labels
}

/** Rótulos no idioma da interface: `const L = useLabels(); L.progress[status]`. */
export function useLabels(): Labels {
  return labelsFor(useContext(I18nContext).locale)
}

export const REVIEW_STATUS_TONE: Record<ReviewStatus, string> = {
  open: 'tag-accent',
  changes_requested: 'tag-warning',
  accepted: 'tag-success',
  closed: '',
}

// Constantes em pt-BR mantidas só para código ainda não migrado; use useLabels() em componentes.
const PT = labelsFor(DEFAULT_LOCALE)
/** @deprecated use useLabels().reviewStatus */
export const REVIEW_STATUS_LABEL = PT.reviewStatus
/** @deprecated use useLabels().requestStatus */
export const REQUEST_STATUS_LABEL = PT.requestStatus
/** @deprecated use useLabels().verdict */
export const VERDICT_LABEL = PT.verdict
/** @deprecated use useLabels().stageKind */
export const STAGE_KIND_LABEL = PT.stageKind
/** @deprecated use useLabels().role */
export const ROLE_LABEL = PT.role
/** @deprecated use useLabels().sessionRole */
export const SESSION_ROLE_LABEL = PT.sessionRole
/** @deprecated use useLabels().format */
export const FORMAT_LABEL = PT.format
/** @deprecated use useLabels().difficulty */
export const DIFFICULTY_LABEL = PT.difficulty
/** @deprecated use useLabels().access */
export const ACCESS_LABEL = PT.access
/** @deprecated use useLabels().language */
export const LANGUAGE_LABEL = PT.language
/** @deprecated use useLabels().courseAccess */
export const COURSE_ACCESS_LABEL = PT.courseAccess
/** @deprecated use useLabels().certificate */
export const CERTIFICATE_LABEL = PT.certificate
/** @deprecated use useLabels().platform */
export const PLATFORM_LABEL = PT.platform
