import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useLocale } from '../i18n/hooks'
import { isLocale, type Locale } from '../i18n/locales'
import { api } from './client'
import type {
  Activity,
  ConceptPage,
  Attempt,
  ContinueView,
  Course,
  Evidence,
  FocusBlock,
  FocusCalendar,
  GroupDetail,
  GroupProjectDetail,
  HelpSignal,
  LanguagesIndex,
  Me,
  MemberProgress,
  Metrics,
  MyReviews,
  Note,
  Policies,
  Project,
  ProjectSummary,
  Resource,
  ResourceEvent,
  ReviewRequest,
  ReviewThread,
  Roadmap,
  SelfAssessment,
  StudyGap,
  StudySession,
  Suggestion,
  TeamSession,
  TeamSessionDetail,
  TopicPage,
  TopicProgress,
  TopicWorkspace,
} from './types'

// Chaves de cache. Prefixos permitem invalidar em grupo (ex.: tudo de "me").
export const keys = {
  me: ['me'] as const,
  // Currículo: o idioma faz parte da chave. Com staleTime: Infinity, uma chave sem lang
  // devolveria do cache o texto no idioma anterior depois da troca.
  roadmap: (lang: Locale) => ['curriculum', 'roadmap', lang] as const,
  policies: (lang: Locale) => ['curriculum', 'policies', lang] as const,
  topic: (id: string, lang: Locale) => ['curriculum', 'topic', id, lang] as const,
  resources: (filters: Record<string, string>, lang: Locale) => ['curriculum', 'resources', filters, lang] as const,
  projects: (lang: Locale) => ['curriculum', 'projects', lang] as const,
  project: (id: string, lang: Locale) => ['curriculum', 'project', id, lang] as const,
  courses: (filters: CourseFilters, lang: Locale) => ['curriculum', 'courses', filters, lang] as const,
  languages: (lang: Locale) => ['curriculum', 'languages', lang] as const,
  concept: (id: string, lang: Locale) => ['curriculum', 'concept', id, lang] as const,
  continue: ['mine', 'continue'] as const,
  progress: ['mine', 'progress'] as const,
  workspace: (topicId: string) => ['mine', 'workspace', topicId] as const,
  sessions: ['mine', 'sessions'] as const,
  attempts: ['mine', 'attempts'] as const,
  evidence: ['mine', 'evidence'] as const,
  notes: ['mine', 'notes'] as const,
  assessments: ['mine', 'assessments'] as const,
  resourceEvents: ['mine', 'resource-events'] as const,
  myReviews: ['mine', 'reviews'] as const,
  focus: ['mine', 'focus'] as const,
  metrics: ['mine', 'metrics'] as const,
  calendar: (year: number | null, tz: string) => ['mine', 'calendar', year, tz] as const,
  activity: (days: number, tz: string) => ['mine', 'activity', days, tz] as const,
  studyGaps: ['mine', 'study-gaps'] as const,
  group: (id: string) => ['group', id] as const,
  groupPart: (id: string, part: string) => ['group', id, part] as const,
  review: (id: string) => ['review', id] as const,
  teamSession: (id: string) => ['team-session', id] as const,
  groupProject: (id: string) => ['group-project', id] as const,
}

const MINE: QueryKey = ['mine']

function useInvalidate() {
  const qc = useQueryClient()
  return (...prefixes: QueryKey[]) => Promise.all(prefixes.map((queryKey) => qc.invalidateQueries({ queryKey })))
}

// --- Autenticação ---------------------------------------------------------------

export function useMe() {
  return useQuery({ queryKey: keys.me, queryFn: () => api.get<Me>('/api/auth/me'), retry: false })
}

/**
 * Troca de pessoa: descarta o cache da sessão anterior, mas mantém a query `me` viva. Com
 * `qc.clear()` ela seria removida e o I18nProvider (que já a observa) ficaria preso na antiga,
 * sem seguir o idioma do perfil que acabou de entrar.
 */
function useSignIn() {
  const qc = useQueryClient()
  return (me: Me) => {
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== keys.me[0] })
    qc.setQueryData(keys.me, me)
  }
}

/**
 * Login. `locale`: idioma escolhido na própria tela de entrar; se diferente do perfil, o perfil
 * é atualizado logo depois (a escolha explícita vale mais que a gravada antes).
 */
export function useLogin() {
  const signIn = useSignIn()
  return useMutation({
    mutationFn: async ({ locale, ...body }: { email: string; password: string; locale?: Locale }) => {
      const me = await api.post<Me>('/api/auth/login', body)
      if (!locale || me.locale === locale) return me
      // Falhar aqui não impede a entrada: segue com o idioma do perfil.
      return api.patch<Me>('/api/auth/me', { locale }).catch(() => me)
    },
    onSuccess: signIn,
  })
}

export function useRegister() {
  const signIn = useSignIn()
  return useMutation({
    mutationFn: (body: { email: string; displayName: string; password: string; locale: Locale }) =>
      api.post<Me>('/api/auth/register', body),
    onSuccess: signIn,
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<void>('/api/auth/logout'),
    onSuccess: async () => {
      // Como no login: sem qc.clear(), que removeria a query `me` debaixo do I18nProvider e o
      // deixaria achando que ainda há sessão (idioma do perfil por cima da escolha local e PATCH
      // sem login). Resetar `me` zera o dado no lugar e avisa quem observa; o resto é descartado.
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== keys.me[0] })
      await qc.resetQueries({ queryKey: keys.me })
    },
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { displayName?: string; weeklyMode?: string; locale?: Me['locale'] }) => api.patch<Me>('/api/auth/me', body),
    onSuccess: (me, body) => {
      const before = qc.getQueryData<Me>(keys.me)?.locale
      qc.setQueryData(keys.me, me)
      // Sem ?lang, /api/me/continue e /api/me/topics/{id} devolvem textos de conteúdo no locale
      // salvo: trocar o idioma exige buscar de novo todos os dados pessoais.
      const localeChanged = body.locale !== undefined && body.locale !== before
      void qc.invalidateQueries({ queryKey: localeChanged ? MINE : keys.continue })
    },
  })
}

// --- Currículo ---------------------------------------------------------------------

/**
 * Trocar o idioma muda a chave do currículo; sem placeholder a query volta a "pending", a página
 * vira skeleton e desmonta (perdendo rascunhos digitados). Aqui o dado anterior fica na tela até
 * o novo idioma chegar, mas só quando a chave difere apenas no idioma (o último elemento): ao
 * navegar para outro tópico, mostrar o tópico anterior seria mentira.
 */
function keepAcrossLang<T>(previous: T | undefined, previousQuery?: { queryKey: QueryKey }, key?: QueryKey): T | undefined {
  if (!previousQuery || !key) return undefined
  const before = previousQuery.queryKey
  if (before.length !== key.length) return undefined
  const same = before.slice(0, -1).every((part, i) => JSON.stringify(part) === JSON.stringify(key[i]))
  return same ? previous : undefined
}

/** Opções comuns das queries de currículo: cache eterno e dado anterior durante a troca de idioma. */
function curriculumQuery<T>(queryKey: QueryKey, queryFn: () => Promise<T>) {
  return {
    queryKey,
    queryFn,
    staleTime: Infinity,
    placeholderData: (previous: T | undefined, previousQuery?: { queryKey: QueryKey }) =>
      keepAcrossLang(previous, previousQuery, queryKey),
  }
}

/**
 * Idioma do conteúdo = idioma da interface (?lang= em todo /api/curriculum). Lê o perfil aqui
 * também: uma rota recém-montada já vê `me` no cache antes de o I18nProvider ser notificado,
 * e buscaria uma vez no idioma anterior. Durante a troca otimista vale o idioma escolhido.
 */
function useContentLang(): Locale {
  const { locale, switching } = useLocale()
  const { data: me } = useQuery({ queryKey: keys.me, queryFn: () => api.get<Me>('/api/auth/me'), retry: false, enabled: false })
  if (switching || !me || !isLocale(me.locale)) return locale
  return me.locale
}

/** URL de currículo com ?lang= somado aos outros parâmetros. */
function curriculumUrl(path: string, params: Record<string, string> = {}, lang: Locale) {
  return `${path}?${new URLSearchParams({ ...params, lang })}`
}

export function useRoadmap() {
  const lang = useContentLang()
  return useQuery(curriculumQuery(keys.roadmap(lang), () => api.get<Roadmap>(curriculumUrl('/api/curriculum', {}, lang))))
}

export function usePolicies() {
  const lang = useContentLang()
  return useQuery(curriculumQuery(keys.policies(lang), () => api.get<Policies>(curriculumUrl('/api/curriculum/policies', {}, lang))))
}

export function useTopicPage(id: string) {
  const lang = useContentLang()
  return useQuery(curriculumQuery(keys.topic(id, lang), () => api.get<TopicPage>(curriculumUrl(`/api/curriculum/topics/${encodeURIComponent(id)}`, {}, lang))))
}

export function useResources(filters: Record<string, string>) {
  const lang = useContentLang()
  const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v))
  return useQuery(curriculumQuery(keys.resources(params, lang), () => api.get<Resource[]>(curriculumUrl('/api/curriculum/resources', params, lang))))
}

/** Busca rápida na biblioteca (paleta de comandos): só consulta com 2+ caracteres. */
export function useResourceSearch(q: string) {
  const lang = useContentLang()
  return useQuery({
    ...curriculumQuery(keys.resources({ q }, lang), () => api.get<Resource[]>(curriculumUrl('/api/curriculum/resources', { q }, lang))),
    enabled: q.length >= 2,
  })
}

export function useProjects() {
  const lang = useContentLang()
  return useQuery(curriculumQuery(keys.projects(lang), () => api.get<ProjectSummary[]>(curriculumUrl('/api/curriculum/projects', {}, lang))))
}

export function useProject(id: string) {
  const lang = useContentLang()
  return useQuery(curriculumQuery(keys.project(id, lang), () => api.get<Project>(curriculumUrl(`/api/curriculum/projects/${encodeURIComponent(id)}`, {}, lang))))
}

export interface CourseFilters {
  stage?: string
  topic?: string
}

/** Cursos completos que cobrem uma etapa e/ou um tópico (filtros combinam com E). */
export function useCourses(filters: CourseFilters = {}) {
  const lang = useContentLang()
  const params = Object.fromEntries(Object.entries(filters).filter((e): e is [string, string] => Boolean(e[1])))
  return useQuery(curriculumQuery(keys.courses(params, lang), () => api.get<Course[]>(curriculumUrl('/api/curriculum/courses', params, lang))))
}

/** Trilhas por linguagem e a lista de conceitos (matriz conceito × linguagem). */
export function useLanguages() {
  const lang = useContentLang()
  return useQuery(curriculumQuery(keys.languages(lang), () => api.get<LanguagesIndex>(curriculumUrl('/api/curriculum/languages', {}, lang))))
}

/** Um conceito com as 5 linguagens (comparação lado a lado). */
export function useConcept(id: string) {
  const lang = useContentLang()
  return useQuery(curriculumQuery(keys.concept(id, lang), () => api.get<ConceptPage>(curriculumUrl(`/api/curriculum/languages/${encodeURIComponent(id)}`, {}, lang))))
}

// --- Registros pessoais -------------------------------------------------------------

export function useContinue() {
  return useQuery({ queryKey: keys.continue, queryFn: () => api.get<ContinueView>('/api/me/continue') })
}

export function useMyProgress() {
  return useQuery({ queryKey: keys.progress, queryFn: () => api.get<Record<string, TopicProgress>>('/api/me/progress') })
}

export function useTopicWorkspace(topicId: string) {
  return useQuery({
    queryKey: keys.workspace(topicId),
    queryFn: () => api.get<TopicWorkspace>(`/api/me/topics/${encodeURIComponent(topicId)}`),
  })
}

export function useSessions() {
  return useQuery({ queryKey: keys.sessions, queryFn: () => api.get<StudySession[]>('/api/me/study-sessions') })
}

export function useAttempts() {
  return useQuery({ queryKey: keys.attempts, queryFn: () => api.get<Attempt[]>('/api/me/attempts') })
}

export function useMyEvidence() {
  return useQuery({ queryKey: keys.evidence, queryFn: () => api.get<Evidence[]>('/api/me/evidence') })
}

export function useMyNotes() {
  return useQuery({ queryKey: keys.notes, queryFn: () => api.get<Note[]>('/api/me/notes') })
}

export function useMyAssessments() {
  return useQuery({ queryKey: keys.assessments, queryFn: () => api.get<SelfAssessment[]>('/api/me/self-assessments') })
}

export function useMyResourceEvents() {
  return useQuery({ queryKey: keys.resourceEvents, queryFn: () => api.get<ResourceEvent[]>('/api/me/resource-events') })
}

/** Qualquer registro pessoal novo pode mudar progresso, painel e área do tópico. */
function useMineMutation<TBody, TResult>(fn: (body: TBody) => Promise<TResult>, extra: QueryKey[] = []) {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: fn, onSuccess: () => invalidate(MINE, ...extra) })
}

export function useRecordResourceEvent() {
  return useMineMutation((body: { resourceId: string; topicId?: string; kind: 'opened' | 'finished'; note?: string }) =>
    api.post<ResourceEvent>('/api/me/resource-events', body),
  )
}

export function useStartAttempt() {
  return useMineMutation((body: { topicId: string; exerciseId?: string; prediction?: string }) =>
    api.post<Attempt>('/api/me/attempts', body),
  )
}

export function useUpdateAttempt() {
  return useMineMutation(({ id, ...body }: { id: string; notes?: string; status?: string; aiAssistance?: string; prediction?: string }) =>
    api.patch<Attempt>(`/api/me/attempts/${id}`, body),
  )
}

export function useAddSelfAssessment() {
  return useMineMutation((body: { topicId: string; level: number; note?: string }) =>
    api.post<SelfAssessment>('/api/me/self-assessments', body),
  )
}

export function useStartSession() {
  return useMineMutation((body: { mode: string; topicId?: string }) => api.post<StudySession>('/api/me/study-sessions', body))
}

export function useUpdateSession() {
  return useMineMutation(
    ({ id, ...body }: { id: string; topicId?: string; summary?: string; restartNote?: string; nextAction?: string; end?: boolean }) =>
      api.patch<StudySession>(`/api/me/study-sessions/${id}`, body),
  )
}

export interface NewEvidence {
  topicId?: string
  projectId?: string
  milestoneId?: string
  attemptId?: string
  groupId?: string
  kind: Evidence['kind']
  title: string
  body?: string
  url?: string
  aiAssistance?: string
  visibility?: Evidence['visibility']
}

export function useCreateEvidence() {
  return useMineMutation((body: NewEvidence) => api.post<Evidence>('/api/evidence', body), [['group']])
}

export function useCreateNote() {
  return useMineMutation(
    (body: { title: string; body?: string; topicId?: string; groupId?: string; visibility?: string }) =>
      api.post<Note>('/api/notes', body),
    [['group']],
  )
}

export function useUpdateNote() {
  return useMineMutation(
    ({ id, ...body }: { id: string; title?: string; body?: string; visibility?: string; groupId?: string }) =>
      api.patch<Note>(`/api/notes/${id}`, body),
    [['group']],
  )
}

// --- Revisões ---------------------------------------------------------------------

export function useMyReviews() {
  return useQuery({ queryKey: keys.myReviews, queryFn: () => api.get<MyReviews>('/api/me/review-requests') })
}

export function useReviewThread(id: string) {
  return useQuery({ queryKey: keys.review(id), queryFn: () => api.get<ReviewThread>(`/api/review-requests/${id}`) })
}

export function useRequestReview() {
  return useMineMutation(
    ({ evidenceId, ...body }: { evidenceId: string; groupId: string; question?: string; reviewerId?: string }) =>
      api.post<ReviewThread>(`/api/evidence/${evidenceId}/review-requests`, body),
    [['group']],
  )
}

function useReviewAction<TBody>(fn: (id: string, body: TBody) => Promise<ReviewThread>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: TBody }) => fn(id, body),
    onSuccess: (thread) => {
      qc.setQueryData(keys.review(thread.request.id), thread)
      void qc.invalidateQueries({ queryKey: MINE })
      void qc.invalidateQueries({ queryKey: ['group'] })
    },
  })
}

export function useGiveFeedback() {
  return useReviewAction((id, body: { verdict: string; body: string }) =>
    api.post<ReviewThread>(`/api/review-requests/${id}/feedback`, body),
  )
}

export function useClaimReview() {
  return useReviewAction((id, _body: void) => api.post<ReviewThread>(`/api/review-requests/${id}/claim`))
}

export function useCloseReview() {
  return useReviewAction((id, _body: void) => api.post<ReviewThread>(`/api/review-requests/${id}/close`))
}

// --- Grupo e time -------------------------------------------------------------------

export function useGroup(id: string | undefined) {
  return useQuery({
    queryKey: keys.group(id ?? ''),
    queryFn: () => api.get<GroupDetail>(`/api/groups/${id}`),
    enabled: Boolean(id),
  })
}

function useGroupList<T>(groupId: string | undefined, part: string, path: string) {
  return useQuery({
    queryKey: keys.groupPart(groupId ?? '', part),
    queryFn: () => api.get<T>(`/api/groups/${groupId}/${path}`),
    enabled: Boolean(groupId),
  })
}

export const useGroupReviews = (groupId?: string) => useGroupList<ReviewRequest[]>(groupId, 'reviews', 'review-requests')
export const useGroupSignals = (groupId?: string) => useGroupList<HelpSignal[]>(groupId, 'signals', 'signals')
export const useGroupSessions = (groupId?: string) => useGroupList<TeamSession[]>(groupId, 'sessions', 'team-sessions')
export const useGroupProjects = (groupId?: string) => useGroupList<GroupProjectDetail[]>(groupId, 'projects', 'projects')
export const useGroupProgress = (groupId?: string) => useGroupList<MemberProgress[]>(groupId, 'progress', 'progress')
export const useGroupNotes = (groupId?: string) => useGroupList<Note[]>(groupId, 'notes', 'notes')
export const useGroupEvidence = (groupId?: string) => useGroupList<Evidence[]>(groupId, 'evidence', 'evidence')
export const useGroupSuggestions = (groupId?: string) =>
  useGroupList<Suggestion[]>(groupId, 'suggestions', 'resource-suggestions')

function useGroupMutation<TBody, TResult>(fn: (body: TBody) => Promise<TResult>) {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: fn, onSuccess: () => invalidate(['group'], keys.me, MINE) })
}

export function useCreateGroup() {
  return useGroupMutation((body: { name: string }) => api.post<GroupDetail>('/api/groups', body))
}

export function useJoinGroup() {
  return useGroupMutation((body: { inviteCode: string }) => api.post<GroupDetail>('/api/groups/join', body))
}

export function useAddSignal(groupId: string) {
  return useGroupMutation((body: { kind: string; topicId?: string; body: string }) =>
    api.post<HelpSignal>(`/api/groups/${groupId}/signals`, body),
  )
}

export function useResolveSignal() {
  return useGroupMutation((id: string) => api.post<HelpSignal>(`/api/signals/${id}/resolve`))
}

export function useCreateTeamSession(groupId: string) {
  return useGroupMutation((body: { title: string; scheduledFor?: string; topicId?: string; agenda?: string }) =>
    api.post<TeamSessionDetail>(`/api/groups/${groupId}/team-sessions`, body),
  )
}

export function useTeamSession(id: string) {
  return useQuery({ queryKey: keys.teamSession(id), queryFn: () => api.get<TeamSessionDetail>(`/api/team-sessions/${id}`) })
}

export function useSuggestedRoles(groupId: string | undefined) {
  return useGroupList<{ userId: string; role: string }[]>(groupId, 'suggested-roles', 'team-sessions/suggested-roles')
}

function useTeamSessionMutation<TBody>(fn: (id: string, body: TBody) => Promise<TeamSessionDetail>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: TBody }) => fn(id, body),
    onSuccess: (detail) => {
      qc.setQueryData(keys.teamSession(detail.session.id), detail)
      void qc.invalidateQueries({ queryKey: ['group'] })
    },
  })
}

export const useUpdateTeamSession = () =>
  useTeamSessionMutation((id, body: Partial<Pick<TeamSession, 'title' | 'agenda' | 'findings' | 'nextSteps'>>) =>
    api.patch<TeamSessionDetail>(`/api/team-sessions/${id}`, body),
  )

export const useSetTeamRoles = () =>
  useTeamSessionMutation((id, body: { userId: string; role: string }[]) =>
    api.put<TeamSessionDetail>(`/api/team-sessions/${id}/roles`, body),
  )

export const useSetContribution = () =>
  useTeamSessionMutation((id, body: { role: string; contribution: string }) =>
    api.patch<TeamSessionDetail>(`/api/team-sessions/${id}/roles/${body.role}/contribution`, {
      contribution: body.contribution,
    }),
  )

export function useStartGroupProject(groupId: string) {
  return useGroupMutation((body: { projectId: string }) =>
    api.post<GroupProjectDetail>(`/api/groups/${groupId}/projects`, body),
  )
}

export function useGroupProject(id: string) {
  return useQuery({ queryKey: keys.groupProject(id), queryFn: () => api.get<GroupProjectDetail>(`/api/group-projects/${id}`) })
}

export function useSetMilestone() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, milestoneId, status }: { id: string; milestoneId: string; status: string }) =>
      api.put<GroupProjectDetail>(`/api/group-projects/${id}/milestones/${milestoneId}`, { status }),
    onSuccess: (detail) => {
      qc.setQueryData(keys.groupProject(detail.groupProject.id), detail)
      void qc.invalidateQueries({ queryKey: ['group'] })
    },
  })
}

export function useSuggestResource(groupId: string) {
  return useGroupMutation((body: { title: string; url: string; topicIds: string[]; rationale?: string }) =>
    api.post<Suggestion>(`/api/groups/${groupId}/resource-suggestions`, body),
  )
}

export function useReviewSuggestion() {
  return useGroupMutation(({ id, ...body }: { id: string; status: 'accepted' | 'rejected'; note?: string }) =>
    api.post<Suggestion>(`/api/resource-suggestions/${id}/review`, body),
  )
}

// --- Foco (pomodoro) e métricas -----------------------------------------------------------

/** Fuso do navegador, para as métricas agruparem por semana e hora locais. */
export const localTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

export function useCurrentFocus() {
  return useQuery({
    queryKey: keys.focus,
    // 204 (nenhum bloco aberto) vira null: o React Query não aceita undefined como dado.
    queryFn: async () => (await api.get<FocusBlock | undefined>('/api/me/focus-blocks/current')) ?? null,
  })
}

export function useStartFocus() {
  return useMineMutation((body: { kind: FocusBlock['kind']; plannedMinutes: number; topicId?: string }) =>
    api.post<FocusBlock>('/api/me/focus-blocks', body),
  )
}

export function useUpdateFocus() {
  return useMineMutation(({ id, ...body }: { id: string; plannedMinutes?: number; end?: boolean }) =>
    api.patch<FocusBlock>(`/api/me/focus-blocks/${id}`, body),
  )
}

export function useMetrics() {
  return useQuery({
    queryKey: keys.metrics,
    queryFn: () => api.get<Metrics>(`/api/me/metrics?${new URLSearchParams({ tz: localTimeZone(), weeks: '8' })}`),
  })
}

export function useFocusCalendar(year: number | null) {
  // O fuso entra na chave: outro fuso é outro calendário de dias locais, não o mesmo cache.
  const tz = localTimeZone()
  return useQuery({
    queryKey: keys.calendar(year, tz),
    queryFn: () =>
      api.get<FocusCalendar>(`/api/me/focus-calendar?${new URLSearchParams({ tz, ...(year ? { year: String(year) } : {}) })}`),
  })
}

// --- Painel pessoal ---------------------------------------------------------------------

/** O que a pessoa fez nos últimos `days` dias locais (no fuso do navegador). */
export function useActivity(days = 7) {
  // O fuso entra na chave: outro fuso é outra janela de dias locais, não o mesmo cache.
  const tz = localTimeZone()
  return useQuery({
    queryKey: keys.activity(days, tz),
    queryFn: () => api.get<Activity>(`/api/me/activity?${new URLSearchParams({ days: String(days), tz })}`),
  })
}

/** Lacunas do ciclo: tentativa sem evidência, evidência sem revisão, tópico sem autoavaliação. */
export function useStudyGaps() {
  return useQuery({ queryKey: keys.studyGaps, queryFn: () => api.get<StudyGap[]>('/api/me/study-gaps') })
}
