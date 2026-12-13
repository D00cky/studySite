// Handlers MSW do modo mock: cobrem toda a API usada em api/queries.ts. Leituras saem do
// estado do cenário (derive.ts); mutações respondem com sucesso e atualizam o estado em memória,
// então painel, progresso e tópico mudam juntos como com o backend real.
import { http, HttpResponse, type HttpHandler } from 'msw'
import type {
  Attempt,
  ContentLang,
  Evidence,
  FocusBlock,
  HelpSignal,
  Note,
  ResourceEvent,
  ReviewRequest,
  SelfAssessment,
  SessionRoleId,
  StudySession,
  Suggestion,
  TeamSessionDetail,
  Verdict,
  WeeklyModeId,
} from '../api/types'
import type { NewEvidence } from '../api/queries'
import { csrfHandler } from './common'
import {
  conceptPage,
  findProject,
  findTopic,
  languagesIndex,
  parseLang,
  policies,
  projectSummaries,
  roadmap,
  searchCourses,
  searchResources,
  topicPage,
} from './curriculum'
import * as derive from './derive'
import { mockId, type MockState } from './scenarios'

const notFound = (detail: string) => HttpResponse.json({ status: 404, detail }, { status: 404 })
const badRequest = (detail: string) => HttpResponse.json({ status: 400, detail }, { status: 400 })
const conflict = (detail: string) => HttpResponse.json({ status: 409, detail }, { status: 409 })
const nowIso = () => new Date().toISOString()

/**
 * Idioma dos textos de conteúdo em /api/me/* (ProgressController.languageFor): ?lang= explícito
 * ou, sem ele, o locale salvo do perfil.
 */
function withMyLang(s: MockState, request: Request, respond: (lang: ContentLang) => Response) {
  const raw = new URL(request.url).searchParams.get('lang')
  if (raw === null) return respond(s.me.locale === 'en' ? 'en' : 'pt-BR')
  return withLang(request, respond)
}

/** Valida ?lang= e chama o handler no idioma pedido (400 para idioma desconhecido, como a API). */
function withLang(request: Request, respond: (lang: ContentLang) => Response) {
  const raw = new URL(request.url).searchParams.get('lang')
  const lang = parseLang(raw)
  return lang ? respond(lang) : badRequest(`Idioma não suportado: ${raw} (use pt-BR ou en)`)
}
const param = (p: string | readonly string[] | undefined) => String(p)

const API = '/api'

export function mockHandlers(s: MockState): HttpHandler[] {
  const me = () => s.me
  const group = (id: string) => s.groups.find((g) => g.id === id && g.members.some((m) => m.userId === s.me.id))
  const review = (id: string) => s.reviews.find((r) => r.request.id === id)

  return [
    // --- Autenticação ------------------------------------------------------------------
    csrfHandler(),
    http.get(`${API}/auth/me`, () => (s.signedOut ? new HttpResponse(null, { status: 401 }) : HttpResponse.json(me()))),
    http.patch(`${API}/auth/me`, async ({ request }) => {
      const body = (await request.json()) as { displayName?: string; weeklyMode?: WeeklyModeId; locale?: string }
      if (body.displayName) s.me.displayName = body.displayName
      if (body.weeklyMode) s.me.weeklyMode = body.weeklyMode
      // Como o backend: só os idiomas da interface; outro valor é 400.
      if (body.locale !== undefined) {
        if (body.locale !== 'pt-BR' && body.locale !== 'en') return badRequest('Idioma não suportado.')
        s.me.locale = body.locale
      }
      return HttpResponse.json(me())
    }),
    // Login e cadastro aceitam qualquer credencial e voltam para a mesma pessoa do cenário.
    http.post(`${API}/auth/login`, () => {
      s.signedOut = false
      return HttpResponse.json(me())
    }),
    // Cadastro: como o backend, `locale` opcional (pt-BR | en) vira o idioma do perfil.
    http.post(`${API}/auth/register`, async ({ request }) => {
      const body = (await request.json()) as { locale?: string }
      if (body.locale !== undefined && body.locale !== 'pt-BR' && body.locale !== 'en') return badRequest('Idioma não suportado.')
      s.signedOut = false
      s.me.locale = body.locale ?? 'pt-BR'
      return HttpResponse.json(me(), { status: 201 })
    }),
    http.post(`${API}/auth/logout`, () => {
      s.signedOut = true
      return new HttpResponse(null, { status: 204 })
    }),

    // --- Currículo ---------------------------------------------------------------------
    // ?lang= como no backend: ausente = pt-BR, en = overlay mesclado, outro valor = 400.
    http.get(`${API}/curriculum`, ({ request }) => withLang(request, (lang) => HttpResponse.json(roadmap(lang)))),
    // Políticas ainda não têm overlay: en devolve o pt-BR (o lang só é validado).
    http.get(`${API}/curriculum/policies`, ({ request }) => withLang(request, () => HttpResponse.json(policies))),
    http.get(`${API}/curriculum/topics/:id`, ({ params, request }) =>
      withLang(request, (lang) => {
        const page = topicPage(param(params.id), lang)
        return page ? HttpResponse.json(page) : notFound('Tópico não encontrado.')
      }),
    ),
    http.get(`${API}/curriculum/resources`, ({ request }) =>
      withLang(request, (lang) => HttpResponse.json(searchResources(new URL(request.url).searchParams, lang))),
    ),
    http.get(`${API}/curriculum/courses`, ({ request }) =>
      withLang(request, (lang) => {
        const courses = searchCourses(new URL(request.url).searchParams, lang)
        return courses ? HttpResponse.json(courses) : badRequest('Etapa ou tópico desconhecido.')
      }),
    ),
    http.get(`${API}/curriculum/projects`, ({ request }) => withLang(request, (lang) => HttpResponse.json(projectSummaries(lang)))),
    http.get(`${API}/curriculum/projects/:id`, ({ params, request }) =>
      withLang(request, (lang) => {
        const p = findProject(param(params.id), lang)
        return p ? HttpResponse.json(p) : notFound('Projeto não encontrado.')
      }),
    ),
    http.get(`${API}/curriculum/languages`, ({ request }) => withLang(request, (lang) => HttpResponse.json(languagesIndex(lang)))),
    http.get(`${API}/curriculum/languages/:id`, ({ params, request }) =>
      withLang(request, (lang) => {
        const c = conceptPage(param(params.id), lang)
        return c ? HttpResponse.json(c) : notFound('Conceito não encontrado.')
      }),
    ),

    // --- Registros pessoais --------------------------------------------------------------
    http.get(`${API}/me/continue`, ({ request }) => withMyLang(s, request, (lang) => HttpResponse.json(derive.continueView(s, lang)))),
    http.get(`${API}/me/progress`, () => HttpResponse.json(derive.progressOf(s, s.me.id))),
    http.get(`${API}/me/activity`, ({ request }) => {
      const params = new URL(request.url).searchParams
      const tz = params.get('tz') ?? 'UTC'
      try {
        new Intl.DateTimeFormat('en', { timeZone: tz })
      } catch {
        return badRequest(`Fuso horário inválido: ${tz}`)
      }
      return HttpResponse.json(derive.activity(s, Number(params.get('days') ?? 7) || 7, tz))
    }),
    http.get(`${API}/me/study-gaps`, () => HttpResponse.json(derive.studyGaps(s))),
    http.get(`${API}/me/topics/:topicId`, ({ params, request }) => {
      const id = param(params.topicId)
      return findTopic(id) ? withMyLang(s, request, (lang) => HttpResponse.json(derive.workspace(s, id, lang))) : notFound('Tópico não encontrado.')
    }),
    http.get(`${API}/me/study-sessions`, () => HttpResponse.json([...s.sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt)))),
    http.get(`${API}/me/attempts`, () => HttpResponse.json([...s.attempts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)))),
    http.get(`${API}/me/evidence`, () =>
      HttpResponse.json(s.evidence.filter((e) => e.userId === s.me.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
    ),
    http.get(`${API}/me/notes`, () =>
      HttpResponse.json(s.notes.filter((n) => n.userId === s.me.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))),
    ),
    http.get(`${API}/me/self-assessments`, () => HttpResponse.json([...s.assessments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))),
    http.get(`${API}/me/resource-events`, () => HttpResponse.json([...s.resourceEvents].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))),

    http.post(`${API}/me/resource-events`, async ({ request }) => {
      const body = (await request.json()) as Omit<ResourceEvent, 'id' | 'createdAt'>
      const event: ResourceEvent = { ...body, id: mockId(), createdAt: nowIso() }
      s.resourceEvents.push(event)
      return HttpResponse.json(event, { status: 201 })
    }),
    http.post(`${API}/me/attempts`, async ({ request }) => {
      const body = (await request.json()) as { topicId: string; exerciseId?: string; prediction?: string }
      const topic = findTopic(body.topicId)
      if (!topic) return notFound('Tópico não encontrado.')
      const at = nowIso()
      const attempt: Attempt = {
        id: mockId(),
        topicId: body.topicId,
        exerciseId: body.exerciseId ?? topic.exercise?.id ?? 'livre',
        prediction: body.prediction,
        status: 'in_progress',
        startedAt: at,
        updatedAt: at,
      }
      s.attempts.push(attempt)
      return HttpResponse.json(attempt, { status: 201 })
    }),
    http.patch(`${API}/me/attempts/:id`, async ({ params, request }) => {
      const attempt = s.attempts.find((a) => a.id === params.id)
      if (!attempt) return notFound('Tentativa não encontrada.')
      Object.assign(attempt, (await request.json()) as Partial<Attempt>, { updatedAt: nowIso() })
      return HttpResponse.json(attempt)
    }),
    http.post(`${API}/me/self-assessments`, async ({ request }) => {
      const body = (await request.json()) as Omit<SelfAssessment, 'id' | 'createdAt'>
      const a: SelfAssessment = { ...body, id: mockId(), createdAt: nowIso() }
      s.assessments.push(a)
      return HttpResponse.json(a, { status: 201 })
    }),
    http.post(`${API}/me/study-sessions`, async ({ request }) => {
      const body = (await request.json()) as Pick<StudySession, 'mode' | 'topicId'>
      const session: StudySession = { ...body, id: mockId(), startedAt: nowIso() }
      s.sessions.push(session)
      return HttpResponse.json(session, { status: 201 })
    }),
    http.patch(`${API}/me/study-sessions/:id`, async ({ params, request }) => {
      const session = s.sessions.find((x) => x.id === params.id)
      if (!session) return notFound('Sessão não encontrada.')
      const { end, ...rest } = (await request.json()) as Partial<StudySession> & { end?: boolean }
      Object.assign(session, rest)
      if (end && !session.endedAt) session.endedAt = nowIso()
      return HttpResponse.json(session)
    }),

    // --- Evidências e notas ---------------------------------------------------------------
    http.post(`${API}/evidence`, async ({ request }) => {
      const body = (await request.json()) as NewEvidence
      const at = nowIso()
      const e: Evidence = {
        ...body,
        id: mockId(),
        userId: s.me.id,
        authorName: s.me.displayName,
        body: body.body ?? '',
        visibility: body.visibility ?? 'private',
        createdAt: at,
        updatedAt: at,
      }
      s.evidence.push(e)
      return HttpResponse.json(e, { status: 201 })
    }),
    http.get(`${API}/evidence/:id`, ({ params }) => {
      const e = s.evidence.find((x) => x.id === params.id && (x.userId === s.me.id || x.visibility === 'group'))
      return e ? HttpResponse.json(e) : notFound('Evidência não encontrada.')
    }),
    http.post(`${API}/notes`, async ({ request }) => {
      const body = (await request.json()) as Partial<Note> & { title: string }
      const at = nowIso()
      const note: Note = {
        ...body,
        id: mockId(),
        userId: s.me.id,
        authorName: s.me.displayName,
        body: body.body ?? '',
        visibility: body.visibility ?? 'private',
        createdAt: at,
        updatedAt: at,
      }
      s.notes.push(note)
      return HttpResponse.json(note, { status: 201 })
    }),
    http.patch(`${API}/notes/:id`, async ({ params, request }) => {
      const note = s.notes.find((n) => n.id === params.id && n.userId === s.me.id)
      if (!note) return notFound('Nota não encontrada.')
      Object.assign(note, (await request.json()) as Partial<Note>, { updatedAt: nowIso() })
      return HttpResponse.json(note)
    }),

    // --- Revisões ---------------------------------------------------------------------
    http.get(`${API}/me/review-requests`, () => HttpResponse.json(derive.myReviews(s))),
    http.get(`${API}/review-requests/:id`, ({ params }) => {
      const r = review(param(params.id))
      return r && group(r.request.groupId) ? HttpResponse.json(derive.thread(s, r)) : notFound('Pedido de revisão não encontrado.')
    }),
    http.post(`${API}/evidence/:id/review-requests`, async ({ params, request }) => {
      const e = s.evidence.find((x) => x.id === params.id && x.userId === s.me.id)
      if (!e) return notFound('Evidência não encontrada.')
      const body = (await request.json()) as { groupId: string; question?: string; reviewerId?: string }
      const g = group(body.groupId)
      if (!g) return notFound('Grupo não encontrado.')
      // Pedir revisão compartilha a evidência com o grupo.
      e.visibility = 'group'
      e.groupId = g.id
      const at = nowIso()
      const reviewer = g.members.find((m) => m.userId === body.reviewerId)
      const req: ReviewRequest = {
        id: mockId(),
        groupId: g.id,
        evidenceId: e.id,
        evidenceTitle: e.title,
        topicId: e.topicId,
        projectId: e.projectId,
        requesterId: s.me.id,
        requesterName: s.me.displayName,
        reviewerId: reviewer?.userId,
        reviewerName: reviewer?.displayName,
        question: body.question ?? '',
        status: 'open',
        createdAt: at,
        updatedAt: at,
      }
      const state = { request: req, feedback: [] }
      s.reviews.push(state)
      return HttpResponse.json(derive.thread(s, state), { status: 201 })
    }),
    http.post(`${API}/review-requests/:id/feedback`, async ({ params, request }) => {
      const r = review(param(params.id))
      const g = r && group(r.request.groupId)
      if (!r || !g) return notFound('Pedido de revisão não encontrado.')
      const body = (await request.json()) as { verdict: Verdict; body: string }
      const isRequester = r.request.requesterId === s.me.id
      // Quem pediu só comenta; comentar em "mudanças pedidas" reabre o pedido.
      if (isRequester && body.verdict !== 'comment') return badRequest('Quem pediu a revisão só pode comentar.')
      const at = nowIso()
      r.feedback.push({
        id: mockId(),
        authorId: s.me.id,
        authorName: s.me.displayName,
        authorRole: derive.roleIn(g, s.me.id)!,
        verdict: body.verdict,
        body: body.body,
        createdAt: at,
      })
      if (isRequester && r.request.status === 'changes_requested') r.request.status = 'open'
      if (!isRequester && body.verdict !== 'comment') {
        r.request.status = body.verdict
        r.request.reviewerId = s.me.id
        r.request.reviewerName = s.me.displayName
      }
      r.request.updatedAt = at
      return HttpResponse.json(derive.thread(s, r))
    }),
    http.post(`${API}/review-requests/:id/claim`, ({ params }) => {
      const r = review(param(params.id))
      if (!r || !group(r.request.groupId)) return notFound('Pedido de revisão não encontrado.')
      r.request.reviewerId = s.me.id
      r.request.reviewerName = s.me.displayName
      r.request.updatedAt = nowIso()
      return HttpResponse.json(derive.thread(s, r))
    }),
    http.post(`${API}/review-requests/:id/close`, ({ params }) => {
      const r = review(param(params.id))
      if (!r || !group(r.request.groupId)) return notFound('Pedido de revisão não encontrado.')
      r.request.status = 'closed'
      r.request.updatedAt = nowIso()
      return HttpResponse.json(derive.thread(s, r))
    }),

    // --- Grupos -----------------------------------------------------------------------
    http.post(`${API}/groups`, async ({ request }) => {
      const { name } = (await request.json()) as { name: string }
      const g = { id: mockId(), name, inviteCode: 'NOVO-GRUPO-2026', members: [{ userId: s.me.id, displayName: s.me.displayName, role: 'mentor' as const }] }
      s.groups.push(g)
      s.me.groups.push({ id: g.id, name, role: 'mentor' })
      return HttpResponse.json(derive.groupDetail(s, g), { status: 201 })
    }),
    http.post(`${API}/groups/join`, async ({ request }) => {
      const { inviteCode } = (await request.json()) as { inviteCode: string }
      const g = s.groups.find((x) => x.inviteCode === inviteCode.trim())
      if (!g) return notFound('Código de convite inválido. No modo mock, use FUNDAMENTOS-2026.')
      if (!derive.roleIn(g, s.me.id)) {
        g.members.push({ userId: s.me.id, displayName: s.me.displayName, role: 'learner' })
        s.me.groups.push({ id: g.id, name: g.name, role: 'learner' })
      }
      return HttpResponse.json(derive.groupDetail(s, g))
    }),
    http.get(`${API}/groups/:groupId`, ({ params }) => {
      const g = group(param(params.groupId))
      return g ? HttpResponse.json(derive.groupDetail(s, g)) : notFound('Grupo não encontrado.')
    }),
    http.get(`${API}/groups/:groupId/review-requests`, ({ params }) => {
      const g = group(param(params.groupId))
      if (!g) return notFound('Grupo não encontrado.')
      return HttpResponse.json(
        s.reviews.map((r) => r.request).filter((r) => r.groupId === g.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      )
    }),
    http.get(`${API}/groups/:groupId/signals`, ({ params }) =>
      group(param(params.groupId))
        ? HttpResponse.json(s.signals.filter((x) => x.groupId === params.groupId && !x.resolvedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
        : notFound('Grupo não encontrado.'),
    ),
    http.get(`${API}/groups/:groupId/team-sessions/suggested-roles`, ({ params }) => {
      const g = group(param(params.groupId))
      if (!g) return notFound('Grupo não encontrado.')
      const roles: SessionRoleId[] = ['author', 'challenger', 'reviewer', 'synthesizer']
      return HttpResponse.json(g.members.map((m, i) => ({ userId: m.userId, role: roles[i % roles.length] })))
    }),
    http.get(`${API}/groups/:groupId/team-sessions`, ({ params }) =>
      group(param(params.groupId))
        ? HttpResponse.json(
            s.teamSessions
              .map((d) => d.session)
              .filter((x) => x.groupId === params.groupId)
              .sort((a, b) => (b.scheduledFor ?? b.createdAt).localeCompare(a.scheduledFor ?? a.createdAt)),
          )
        : notFound('Grupo não encontrado.'),
    ),
    http.get(`${API}/groups/:groupId/projects`, ({ params }) =>
      group(param(params.groupId))
        ? HttpResponse.json(s.groupProjects.filter((p) => p.groupProject.groupId === params.groupId))
        : notFound('Grupo não encontrado.'),
    ),
    http.get(`${API}/groups/:groupId/progress`, ({ params }) => {
      const g = group(param(params.groupId))
      return g ? HttpResponse.json(derive.groupProgress(s, g)) : notFound('Grupo não encontrado.')
    }),
    http.get(`${API}/groups/:groupId/notes`, ({ params }) =>
      group(param(params.groupId))
        ? HttpResponse.json(s.notes.filter((n) => n.groupId === params.groupId && n.visibility === 'group'))
        : notFound('Grupo não encontrado.'),
    ),
    http.get(`${API}/groups/:groupId/evidence`, ({ params }) =>
      group(param(params.groupId))
        ? HttpResponse.json(s.evidence.filter((e) => e.groupId === params.groupId && e.visibility === 'group'))
        : notFound('Grupo não encontrado.'),
    ),
    http.get(`${API}/groups/:groupId/resource-suggestions`, ({ params }) =>
      group(param(params.groupId))
        ? HttpResponse.json(s.suggestions.filter((x) => x.groupId === params.groupId))
        : notFound('Grupo não encontrado.'),
    ),

    // --- Sinais, sessões do time, projetos e sugestões --------------------------------------
    http.post(`${API}/groups/:groupId/signals`, async ({ params, request }) => {
      if (!group(param(params.groupId))) return notFound('Grupo não encontrado.')
      const body = (await request.json()) as Pick<HelpSignal, 'kind' | 'topicId' | 'body'>
      const signal: HelpSignal = { ...body, id: mockId(), groupId: param(params.groupId), userId: s.me.id, displayName: s.me.displayName, createdAt: nowIso() }
      s.signals.push(signal)
      return HttpResponse.json(signal, { status: 201 })
    }),
    http.post(`${API}/signals/:id/resolve`, ({ params }) => {
      const signal = s.signals.find((x) => x.id === params.id)
      if (!signal) return notFound('Sinal não encontrado.')
      signal.resolvedAt = nowIso()
      return HttpResponse.json(signal)
    }),
    http.post(`${API}/groups/:groupId/team-sessions`, async ({ params, request }) => {
      if (!group(param(params.groupId))) return notFound('Grupo não encontrado.')
      const body = (await request.json()) as { title: string; scheduledFor?: string; topicId?: string; agenda?: string }
      const at = nowIso()
      const detail: TeamSessionDetail = {
        session: { ...body, id: mockId(), groupId: param(params.groupId), agenda: body.agenda ?? '', findings: '', nextSteps: '', createdBy: s.me.id, createdAt: at, updatedAt: at },
        roles: [],
      }
      s.teamSessions.push(detail)
      return HttpResponse.json(detail, { status: 201 })
    }),
    http.get(`${API}/team-sessions/:id`, ({ params }) => {
      const d = s.teamSessions.find((x) => x.session.id === params.id && group(x.session.groupId))
      return d ? HttpResponse.json(d) : notFound('Sessão não encontrada.')
    }),
    http.patch(`${API}/team-sessions/:id`, async ({ params, request }) => {
      const d = s.teamSessions.find((x) => x.session.id === params.id && group(x.session.groupId))
      if (!d) return notFound('Sessão não encontrada.')
      Object.assign(d.session, (await request.json()) as object, { updatedAt: nowIso() })
      return HttpResponse.json(d)
    }),
    http.put(`${API}/team-sessions/:id/roles`, async ({ params, request }) => {
      const d = s.teamSessions.find((x) => x.session.id === params.id)
      const g = d && group(d.session.groupId)
      if (!d || !g) return notFound('Sessão não encontrada.')
      const body = (await request.json()) as { userId: string; role: SessionRoleId }[]
      d.roles = body.map(({ userId, role }) => ({
        userId,
        role,
        displayName: g.members.find((m) => m.userId === userId)?.displayName ?? '?',
        contribution: d.roles.find((r) => r.role === role && r.userId === userId)?.contribution ?? '',
      }))
      return HttpResponse.json(d)
    }),
    http.patch(`${API}/team-sessions/:id/roles/:role/contribution`, async ({ params, request }) => {
      const d = s.teamSessions.find((x) => x.session.id === params.id)
      const role = d?.roles.find((r) => r.role === params.role && r.userId === s.me.id)
      if (!d || !role) return notFound('Papel não encontrado.')
      role.contribution = ((await request.json()) as { contribution: string }).contribution
      return HttpResponse.json(d)
    }),
    http.post(`${API}/groups/:groupId/projects`, async ({ params, request }) => {
      if (!group(param(params.groupId))) return notFound('Grupo não encontrado.')
      const { projectId } = (await request.json()) as { projectId: string }
      const project = findProject(projectId)
      if (!project) return notFound('Projeto não encontrado.')
      if (s.groupProjects.some((p) => p.groupProject.groupId === params.groupId && p.groupProject.projectId === projectId)) {
        return conflict('O grupo já começou este projeto.')
      }
      const detail = {
        groupProject: { id: mockId(), groupId: param(params.groupId), projectId, startedBy: s.me.id, createdAt: nowIso() },
        project,
        milestones: [],
        contributions: [],
      }
      s.groupProjects.push(detail)
      return HttpResponse.json(detail, { status: 201 })
    }),
    http.get(`${API}/group-projects/:id`, ({ params }) => {
      const d = s.groupProjects.find((p) => p.groupProject.id === params.id && group(p.groupProject.groupId))
      if (!d) return notFound('Projeto do grupo não encontrado.')
      return HttpResponse.json({ ...d, contributions: s.evidence.filter((e) => e.projectId === d.project.id && e.visibility === 'group') })
    }),
    http.put(`${API}/group-projects/:id/milestones/:milestoneId`, async ({ params, request }) => {
      const d = s.groupProjects.find((p) => p.groupProject.id === params.id && group(p.groupProject.groupId))
      if (!d) return notFound('Projeto do grupo não encontrado.')
      const { status } = (await request.json()) as { status: 'todo' | 'in_progress' | 'done' }
      const milestoneId = param(params.milestoneId)
      const row = { milestoneId, status, updatedBy: s.me.id, updatedByName: s.me.displayName, updatedAt: nowIso() }
      d.milestones = [...d.milestones.filter((m) => m.milestoneId !== milestoneId), row]
      return HttpResponse.json(d)
    }),
    http.post(`${API}/groups/:groupId/resource-suggestions`, async ({ params, request }) => {
      if (!group(param(params.groupId))) return notFound('Grupo não encontrado.')
      const body = (await request.json()) as { title: string; url: string; topicIds: string[]; rationale?: string }
      const suggestion: Suggestion = {
        ...body,
        rationale: body.rationale ?? '',
        id: mockId(),
        groupId: param(params.groupId),
        suggestedBy: s.me.id,
        suggestedByName: s.me.displayName,
        status: 'pending',
        createdAt: nowIso(),
      }
      s.suggestions.push(suggestion)
      return HttpResponse.json(suggestion, { status: 201 })
    }),
    http.post(`${API}/resource-suggestions/:id/review`, async ({ params, request }) => {
      const suggestion = s.suggestions.find((x) => x.id === params.id)
      if (!suggestion) return notFound('Sugestão não encontrada.')
      const body = (await request.json()) as { status: Suggestion['status']; note?: string }
      suggestion.status = body.status
      suggestion.reviewNote = body.note
      return HttpResponse.json(suggestion)
    }),

    // --- Foco e métricas ----------------------------------------------------------------
    http.get(`${API}/me/focus-blocks/current`, () => {
      derive.closeStale(s)
      const open = s.focusBlocks.find((b) => !b.endedAt)
      return open ? HttpResponse.json(open) : new HttpResponse(null, { status: 204 })
    }),
    http.post(`${API}/me/focus-blocks`, async ({ request }) => {
      derive.closeStale(s)
      if (s.focusBlocks.some((b) => !b.endedAt)) return conflict('Já existe um bloco em andamento. Encerre-o antes de começar outro.')
      const body = (await request.json()) as Pick<FocusBlock, 'kind' | 'plannedMinutes' | 'topicId'>
      const block: FocusBlock = { ...body, id: mockId(), startedAt: nowIso() }
      s.focusBlocks.push(block)
      return HttpResponse.json(block, { status: 201 })
    }),
    http.patch(`${API}/me/focus-blocks/:id`, async ({ params, request }) => {
      const block = s.focusBlocks.find((b) => b.id === params.id)
      if (!block) return notFound('Bloco não encontrado.')
      const body = (await request.json()) as { plannedMinutes?: number; end?: boolean }
      if (body.plannedMinutes) block.plannedMinutes = body.plannedMinutes
      if (body.end && !block.endedAt) block.endedAt = nowIso()
      return HttpResponse.json(block)
    }),
    http.get(`${API}/me/metrics`, ({ request }) => {
      const weeks = Number(new URL(request.url).searchParams.get('weeks') ?? 8)
      return HttpResponse.json(derive.metrics(s, weeks))
    }),
    http.get(`${API}/me/focus-calendar`, ({ request }) => {
      const year = new URL(request.url).searchParams.get('year')
      return HttpResponse.json(derive.calendar(s, year ? Number(year) : null))
    }),
  ]
}
