// Currículo real para o modo mock. curriculum.json é gerado de content/ pelo próprio
// CurriculumLoader do backend (ver GenerateCurriculum.java); aqui só montamos as respostas
// como o CurriculumController faz, em pt-BR ou en (?lang=). Importado como texto (?raw) para
// o TypeScript não inferir um tipo a partir de 2 MB de JSON.
import raw from './curriculum.json?raw'
import type {
  Area,
  ConceptLanguageView,
  ConceptPage,
  ConceptSummary,
  ContentLang,
  Course,
  LanguageId,
  LanguagesIndex,
  LanguageTrack,
  Policies,
  Project,
  ProjectSummary,
  Resource,
  Roadmap,
  Stage,
  Topic,
  TopicPage,
  TopicSummary,
  Translation,
} from '../api/types'

/** Conceito como no YAML (languages é um mapa por linguagem). */
interface ConceptDump {
  id: string
  title: string
  mechanism: string
  topics: string[]
  compareQuestions: string[]
  languages: Record<LanguageId, Omit<ConceptLanguageView, 'lang' | 'fileName' | 'source'>>
  translation?: Translation
}

interface Entities {
  areas: Area[]
  stages: Stage[]
  topics: Topic[]
  resources: Resource[]
  projects: Project[]
  courses: Course[]
  languageTracks: LanguageTrack[]
  concepts: ConceptDump[]
}

interface CurriculumDump extends Entities {
  policies: Policies
  exampleSources: Record<string, string>
  /** Só as entidades com overlay en, já mescladas pelo backend (com translation e fallback). */
  en: Entities
}

const data = JSON.parse(raw) as CurriculumDump

const CONCEPT_LANGUAGES: LanguageId[] = ['c', 'java', 'javascript', 'typescript', 'python']

/** Mesma regra de Curriculum.localized: o overlay en por id; sem overlay, pt-BR com status missing. */
function localize<T extends { id: string; translation?: Translation }>(original: T[], english: T[]): T[] {
  const byId = new Map(english.map((e) => [e.id, e]))
  return original.map((o) => byId.get(o.id) ?? { ...o, translation: { lang: 'en', status: 'missing' } })
}

class Dataset {
  readonly topicIndex: Map<string, Topic>
  readonly resourceIndex: Map<string, Resource>
  readonly projectIndex: Map<string, Project>
  readonly conceptIndex: Map<string, ConceptDump>
  readonly d: Entities

  constructor(d: Entities) {
    this.d = d
    this.topicIndex = new Map(d.topics.map((t) => [t.id, t]))
    this.resourceIndex = new Map(d.resources.map((r) => [r.id, r]))
    this.projectIndex = new Map(d.projects.map((p) => [p.id, p]))
    this.conceptIndex = new Map(d.concepts.map((c) => [c.id, c]))
  }
}

const DATASETS: Record<ContentLang, Dataset> = {
  'pt-BR': new Dataset(data),
  en: new Dataset({
    areas: localize(data.areas, data.en.areas),
    stages: localize(data.stages, data.en.stages),
    topics: localize(data.topics, data.en.topics),
    resources: localize(data.resources, data.en.resources),
    projects: localize(data.projects, data.en.projects),
    courses: localize(data.courses, data.en.courses),
    languageTracks: localize(data.languageTracks, data.en.languageTracks),
    concepts: localize(data.concepts, data.en.concepts),
  }),
}

/** ?lang= como no backend: ausente = pt-BR; valor desconhecido = null (o handler responde 400). */
export function parseLang(value: string | null): ContentLang | null {
  if (value === null || value === 'pt-BR') return 'pt-BR'
  return value === 'en' ? 'en' : null
}

const pt = DATASETS['pt-BR']

// Registros pessoais (derive.ts, scenarios.ts) usam o original pt-BR; os textos de conteúdo
// devolvidos em /api/me/* passam por findTopic(id, lang).
export const stages = data.stages
export const topics = data.topics
export const policies = data.policies

export const findTopic = (id: string, lang: ContentLang = 'pt-BR') => DATASETS[lang].topicIndex.get(id)
export const findResource = (id: string) => pt.resourceIndex.get(id)
export const findProject = (id: string, lang: ContentLang = 'pt-BR') => DATASETS[lang].projectIndex.get(id)

/** Tópicos de uma etapa, na ordem do conteúdo. */
export const topicsOfStage = (stageId: string) => data.topics.filter((t) => t.stage === stageId)

function summary(t: Topic): TopicSummary {
  const { id, stage, section, title, status, objective, prerequisites, related, translation } = t
  return { id, stage, section, title, status, objective, prerequisites, related, translation }
}

export function projectSummary(p: Project): ProjectSummary {
  const { id, title, status, cumulative, track, question, topics: ts, translation } = p
  const minutes = p.milestones.reduce((sum, m) => sum + (m.minutes ?? 0), 0)
  return { id, title, status, cumulative, track, question, topics: ts, milestoneCount: p.milestones.length, minutes, translation }
}

export const roadmap = (lang: ContentLang = 'pt-BR'): Roadmap => {
  const { d } = DATASETS[lang]
  return { areas: d.areas, stages: d.stages, topics: d.topics.map(summary) }
}

export const projectSummaries = (lang: ContentLang = 'pt-BR') => DATASETS[lang].d.projects.map(projectSummary)

/** Mesma montagem de CurriculumController.topic(). */
export function topicPage(id: string, lang: ContentLang = 'pt-BR'): TopicPage | undefined {
  const { d: data, topicIndex, resourceIndex } = DATASETS[lang]
  const resolve = (ids: string[]) => ids.map((r) => resourceIndex.get(r)).filter((r): r is Resource => Boolean(r))
  const topic = topicIndex.get(id)
  if (!topic) return undefined
  const start = topic.resources?.start ? resourceIndex.get(topic.resources.start) : undefined
  const videos = resolve(topic.resources?.videos ?? [])
  const deepDive = resolve([...new Set(topic.deepDive.map((d) => d.resource).filter((r): r is string => Boolean(r)))])

  const candidates = data.resources.filter((r) => r.format === 'book' && r.topics.includes(id))
  const chapterUrls = new Set(candidates.filter((r) => r.section).map((r) => r.url))
  // O item fica onde é lido primeiro: start e deepDive vêm antes de books.
  const readBeforeBooks = new Set([start?.id, ...deepDive.map((r) => r.id)])
  const books = candidates
    .filter((r) => r.section || !chapterUrls.has(r.url))
    .filter((r) => !readBeforeBooks.has(r.id))
    .sort((a, b) => Number(a.priority !== 'core') - Number(b.priority !== 'core'))

  // A leitura complementar não repete o que já aparece em outra lista da página.
  const shownElsewhere = new Set([start?.id, ...[...videos, ...deepDive, ...books].map((r) => r.id)])
  const deeper = resolve((topic.resources?.deeper ?? []).filter((r) => !shownElsewhere.has(r)))

  const inLesson = new Set([...shownElsewhere, ...deeper.map((r) => r.id)])
  const more = data.resources
    .filter((r) => r.topics.includes(id) && !inLesson.has(r.id) && r.format !== 'book')
    .sort(
      (a, b) =>
        Number(a.priority !== 'core') - Number(b.priority !== 'core') ||
        Number(a.language !== 'pt-BR') - Number(b.language !== 'pt-BR') ||
        a.title.localeCompare(b.title),
    )

  return {
    topic,
    stage: data.stages.find((s) => s.id === topic.stage)!,
    startResource: start,
    deeperResources: deeper,
    videos,
    deepDiveResources: deepDive,
    books,
    moreVideos: more.filter((r) => r.format === 'video'),
    moreResources: more.filter((r) => r.format !== 'video'),
    prerequisites: topic.prerequisites.map((p) => summary(topicIndex.get(p)!)),
    unlocks: data.topics.filter((o) => o.prerequisites.includes(id)).map(summary),
    related: topic.related.map((r) => summary(topicIndex.get(r)!)),
    projects: data.projects
      .filter((p) => p.topics.includes(id) || topic.experiment?.project === id)
      .map(projectSummary),
  }
}

/** Busca sem acento e sem diferenciar maiúsculas, como CurriculumController.matches. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

export function searchResources(params: URLSearchParams, lang: ContentLang = 'pt-BR'): Resource[] {
  const q = params.get('q')
  const needle = q && q.trim() ? fold(q) : null
  const eq = (key: string, value: string) => {
    const wanted = params.get(key)
    return wanted === null || wanted === value
  }
  return DATASETS[lang].d.resources.filter(
    (r) =>
      (params.get('topic') === null || r.topics.includes(params.get('topic')!)) &&
      eq('language', r.language) &&
      eq('format', r.format) &&
      eq('difficulty', r.difficulty) &&
      eq('priority', r.priority) &&
      (!needle || [r.title, r.author, r.why, r.section].some((f) => f && fold(f).includes(needle))),
  )
}

/**
 * Mesma filtragem de CurriculumController.courses(): stage e topic combinam com E; id
 * desconhecido devolve null (o handler responde 400).
 */
export function searchCourses(params: URLSearchParams, lang: ContentLang = 'pt-BR'): Course[] | null {
  const stage = params.get('stage')
  const topic = params.get('topic')
  if (stage && !data.stages.some((s) => s.id === stage)) return null
  if (topic && !pt.topicIndex.has(topic)) return null
  return DATASETS[lang].d.courses.filter((c) => (!stage || c.stages.includes(stage)) && (!topic || c.topics.includes(topic)))
}

// --- linguagens (content/languages) -------------------------------------------------------

/**
 * Mesmo ConceptSummary do backend: availableIn exclui as linguagens notApplicable, e
 * notApplicable mapeia cada uma delas ao motivo (já no idioma do dataset), na ordem fixa.
 */
function conceptSummary(c: ConceptDump): ConceptSummary {
  const availableIn = CONCEPT_LANGUAGES.filter((l) => c.languages[l] && !c.languages[l].notApplicable)
  const notApplicable: ConceptSummary['notApplicable'] = {}
  for (const l of CONCEPT_LANGUAGES) {
    const reason = c.languages[l]?.notApplicable
    if (reason) notApplicable[l] = reason
  }
  return { id: c.id, title: c.title, topics: c.topics, availableIn, notApplicable, translation: c.translation }
}

export function languagesIndex(lang: ContentLang = 'pt-BR'): LanguagesIndex {
  const { d } = DATASETS[lang]
  return { tracks: d.languageTracks, concepts: d.concepts.map(conceptSummary) }
}

/** Mesma montagem de CurriculumController.concept(): sempre as 5 colunas, na ordem fixa. */
export function conceptPage(id: string, lang: ContentLang = 'pt-BR'): ConceptPage | undefined {
  const { conceptIndex, topicIndex } = DATASETS[lang]
  const c = conceptIndex.get(id)
  if (!c) return undefined
  const languages = CONCEPT_LANGUAGES.map<ConceptLanguageView>((l) => {
    const x = c.languages[l]
    const fileName = x.example?.split('/').pop()
    const source = x.example ? data.exampleSources[x.example] : undefined
    return { lang: l, ...x, ...(fileName && { fileName }), ...(source !== undefined && { source }) }
  })
  return {
    id: c.id,
    title: c.title,
    mechanism: c.mechanism,
    topics: c.topics.map((t) => summary(topicIndex.get(t)!)),
    compareQuestions: c.compareQuestions,
    languages,
    translation: c.translation,
  }
}
