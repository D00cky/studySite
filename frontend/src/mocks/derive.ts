// Respostas derivadas do estado do mock, seguindo as mesmas regras do backend
// (ProgressService, ProgressController.continueFromHere, FocusController), para que uma
// mutação no estado reflita em painel, progresso e tópico como na API real.
import type {
  Activity,
  ContentLang,
  ActivityEvent,
  ContinueView,
  Evidence,
  Feedback,
  FocusBlock,
  FocusCalendar,
  GroupDetail,
  MemberProgress,
  Metrics,
  MyReviews,
  ProgressStatus,
  ReviewThread,
  Role,
  StudyGap,
  TopicProgress,
  TopicWorkspace,
} from '../api/types'
import { findTopic, policies, stages, topics } from './curriculum'
import type { GroupState, MockState, ReviewState } from './scenarios'

const byDateDesc = <T>(field: (x: T) => string) => (a: T, b: T) => field(b).localeCompare(field(a))

// --- Progresso (ProgressService.derive) ---------------------------------------------------

interface Counts {
  opened: Set<string>
  finished: Set<string>
  attempts: number
  submitted: number
  evidence: number
  shared: number
  accepted: number
  selfLevel?: number
  selfAt?: string
}

function deriveStatus(c: Counts): ProgressStatus {
  if (c.accepted > 0) return 'demonstrated'
  if (c.evidence > 0) return 'evidence'
  if (c.attempts > 0) return 'practicing'
  if (c.opened.size + c.finished.size > 0 || c.selfLevel !== undefined) return 'exploring'
  return 'not_started'
}

const acceptedEvidence = (s: MockState) =>
  new Set(s.reviews.filter((r) => r.request.status === 'accepted').map((r) => r.request.evidenceId))

/**
 * Progresso por tópico. `sharedOnly` reproduz sharedTopicCounts: só evidência compartilhada,
 * revisões aceitas e o último nível de autoavaliação, nunca recursos ou tentativas.
 */
export function progressOf(s: MockState, userId: string, sharedOnly = false): Record<string, TopicProgress> {
  const counts = new Map<string, Counts>()
  const get = (topicId: string) => {
    let c = counts.get(topicId)
    if (!c) counts.set(topicId, (c = { opened: new Set(), finished: new Set(), attempts: 0, submitted: 0, evidence: 0, shared: 0, accepted: 0 }))
    return c
  }
  const accepted = acceptedEvidence(s)
  const isMe = userId === s.me.id

  if (isMe && !sharedOnly) {
    for (const e of s.resourceEvents) if (e.topicId) get(e.topicId)[e.kind === 'opened' ? 'opened' : 'finished'].add(e.resourceId)
    for (const a of s.attempts) {
      const c = get(a.topicId)
      c.attempts++
      if (a.status === 'submitted') c.submitted++
    }
  }
  for (const e of s.evidence) {
    if (e.userId !== userId || !e.topicId) continue
    if (sharedOnly && e.visibility !== 'group') continue
    const c = get(e.topicId)
    c.evidence++
    if (e.visibility === 'group') c.shared++
    if (accepted.has(e.id)) c.accepted++
  }
  if (isMe) {
    for (const a of s.assessments) {
      const c = get(a.topicId)
      if (!c.selfAt || a.createdAt > c.selfAt) {
        c.selfAt = a.createdAt
        c.selfLevel = a.level
      }
    }
  }

  const out: Record<string, TopicProgress> = {}
  for (const [topicId, c] of counts) {
    out[topicId] = {
      topicId,
      status: deriveStatus(c),
      resourcesOpened: c.opened.size,
      resourcesFinished: c.finished.size,
      attempts: c.attempts,
      submittedAttempts: c.submitted,
      evidence: c.evidence,
      sharedEvidence: c.shared,
      acceptedReviews: c.accepted,
      selfLevel: c.selfLevel,
    }
  }
  return out
}

const emptyProgress = (topicId: string): TopicProgress => ({
  topicId,
  status: 'not_started',
  resourcesOpened: 0,
  resourcesFinished: 0,
  attempts: 0,
  submittedAttempts: 0,
  evidence: 0,
  sharedEvidence: 0,
  acceptedReviews: 0,
})

const foundationReady = (p: TopicProgress) =>
  p.acceptedReviews > 0 || p.evidence > 0 || (p.selfLevel !== undefined && p.selfLevel >= 2)

function missingPrerequisites(topicId: string, progress: Record<string, TopicProgress>, lang: ContentLang = 'pt-BR') {
  const t = findTopic(topicId)!
  return t.prerequisites
    .filter((id) => !foundationReady(progress[id] ?? emptyProgress(id)))
    .map((id) => {
      // Textos (título, objetivo, primeira ação) no idioma pedido, como ProgressService com o currículo localizado.
      const p = findTopic(id, lang)!
      return { topicId: id, title: p.title, status: (progress[id] ?? emptyProgress(id)).status, objective: p.objective, firstAction: p.firstAction }
    })
}

export function workspace(s: MockState, topicId: string, lang: ContentLang = 'pt-BR'): TopicWorkspace {
  const progress = progressOf(s, s.me.id)
  const mine = <T extends { topicId?: string }>(list: T[]) => list.filter((x) => x.topicId === topicId)
  return {
    progress: progress[topicId] ?? emptyProgress(topicId),
    missingPrerequisites: missingPrerequisites(topicId, progress, lang),
    resourceEvents: mine(s.resourceEvents).sort(byDateDesc((e) => e.createdAt)),
    attempts: mine(s.attempts).sort(byDateDesc((a) => a.updatedAt)),
    evidence: mine(s.evidence.filter((e) => e.userId === s.me.id)).sort(byDateDesc((e) => e.createdAt)),
    selfAssessments: mine(s.assessments).sort(byDateDesc((a) => a.createdAt)),
    notes: mine(s.notes.filter((n) => n.userId === s.me.id)).sort(byDateDesc((n) => n.updatedAt)),
  }
}

// --- Painel "continue de onde parou" --------------------------------------------------------

/** Frases montadas pelo servidor em volta do conteúdo (ProgressController.PHRASES). */
const PHRASES: Record<ContentLang, {
  respondFeedback: (title: string) => string
  continueAttempt: (title: string) => string
  readObjective: (title: string) => string
  explore: string
  reasonNotStarted: string
  reasonInProgress: string
}> = {
  'pt-BR': {
    respondFeedback: (title) => `Responder ao feedback sobre "${title}"`,
    continueAttempt: (title) => `Continuar o exercício de ${title}`,
    readObjective: (title) => `Ler o objetivo de ${title}`,
    explore: 'Escolha um tópico no roadmap.',
    reasonNotStarted: 'Pré-requisitos com base suficiente e ainda não iniciado.',
    reasonInProgress: 'Em andamento, ainda sem evidência aceita em revisão.',
  },
  en: {
    respondFeedback: (title) => `Reply to the feedback on "${title}"`,
    continueAttempt: (title) => `Continue the exercise for ${title}`,
    readObjective: (title) => `Read the objective of ${title}`,
    explore: 'Pick a topic on the roadmap.',
    reasonNotStarted: 'Prerequisites have enough foundation and it has not been started yet.',
    reasonInProgress: 'In progress, with no evidence accepted in a review yet.',
  },
}

export function continueView(s: MockState, lang: ContentLang = 'pt-BR'): ContinueView {
  const say = PHRASES[lang]
  const progress = progressOf(s, s.me.id)
  const restart = [...s.sessions]
    .filter((x) => x.restartNote || x.nextAction)
    .sort(byDateDesc((x) => x.startedAt))[0]
  const attempt = s.attempts.filter((a) => a.status === 'in_progress').sort(byDateDesc((a) => a.updatedAt))[0]
  const myRequests = s.reviews.filter((r) => r.request.requesterId === s.me.id)
  const changes = myRequests
    .filter((r) => r.request.status === 'changes_requested')
    .map((r) => ({ reviewRequestId: r.request.id, evidenceTitle: r.request.evidenceTitle, topicId: r.request.topicId, updatedAt: r.request.updatedAt }))

  // Primeiro tópico do tronco, já escrito, não demonstrado e com base nos pré-requisitos.
  let suggested: ContinueView['suggestedTopic']
  const core = stages.filter((st) => st.kind === 'core').sort((a, b) => a.order - b.order)
  outer: for (const st of core) {
    for (const t of topics) {
      if (t.stage !== st.id || t.status !== 'authored') continue
      const p = progress[t.id] ?? emptyProgress(t.id)
      if (p.acceptedReviews > 0) continue
      if (missingPrerequisites(t.id, progress).length === 0) {
        const reason = p.status === 'not_started' ? say.reasonNotStarted : say.reasonInProgress
        suggested = { topicId: t.id, title: findTopic(t.id, lang)!.title, reason }
        break outer
      }
    }
  }

  let nextAction: ContinueView['nextAction']
  if (restart?.nextAction) {
    nextAction = { kind: 'restart_note', text: restart.nextAction, topicId: restart.topicId, refId: restart.id }
  } else if (changes[0]) {
    nextAction = { kind: 'respond_feedback', text: say.respondFeedback(changes[0].evidenceTitle), topicId: changes[0].topicId, refId: changes[0].reviewRequestId }
  } else if (attempt) {
    const title = findTopic(attempt.topicId, lang)?.title ?? attempt.topicId
    nextAction = { kind: 'continue_attempt', text: say.continueAttempt(title), topicId: attempt.topicId, refId: attempt.id }
  } else if (suggested) {
    const t = findTopic(suggested.topicId, lang)!
    nextAction = { kind: 'start_topic', text: t.firstAction ?? say.readObjective(t.title), topicId: t.id }
  } else {
    nextAction = { kind: 'explore', text: say.explore }
  }

  const accepted = s.reviews
    .filter((r) => r.request.requesterId === s.me.id && r.request.status === 'accepted')
    .sort(byDateDesc((r) => r.request.updatedAt))[0]
  const recentFeedback: Feedback[] = myRequests
    .flatMap((r) => r.feedback.filter((f) => f.authorId !== s.me.id))
    .sort(byDateDesc((f) => f.createdAt))
    .slice(0, 5)

  return {
    nextAction,
    restartPoint: restart,
    lastDemonstrated: accepted?.request.topicId ? { topicId: accepted.request.topicId, acceptedAt: accepted.request.updatedAt } : undefined,
    activeAttempt: attempt ? { id: attempt.id, topicId: attempt.topicId, exerciseId: attempt.exerciseId, updatedAt: attempt.updatedAt } : undefined,
    changesRequested: changes,
    suggestedTopic: suggested,
    recentFeedback,
    reviewsToGive: awaitingReview(s).length,
    weeklyMode: policies.weeklyModes.find((m) => m.id === s.me.weeklyMode),
  }
}

// --- Revisões ---------------------------------------------------------------------------

const myGroupIds = (s: MockState) => new Set(s.me.groups.map((g) => g.id))

/** Pedidos abertos nos grupos da pessoa, de outras pessoas, sem revisor ou com ela como revisora. */
function awaitingReview(s: MockState) {
  const groups = myGroupIds(s)
  return s.reviews
    .map((r) => r.request)
    .filter((r) => r.status === 'open' && r.requesterId !== s.me.id && (!r.reviewerId || r.reviewerId === s.me.id) && groups.has(r.groupId))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}

export function myReviews(s: MockState): MyReviews {
  return {
    requested: s.reviews.map((r) => r.request).filter((r) => r.requesterId === s.me.id).sort(byDateDesc((r) => r.updatedAt)),
    toReview: awaitingReview(s),
  }
}

export function thread(s: MockState, r: ReviewState): ReviewThread {
  const evidence = s.evidence.find((e) => e.id === r.request.evidenceId) as Evidence
  return { request: r.request, evidence, feedback: r.feedback }
}

// --- Grupo -----------------------------------------------------------------------------

export function roleIn(g: GroupState, userId: string): Role | undefined {
  return g.members.find((m) => m.userId === userId)?.role
}

export function groupDetail(s: MockState, g: GroupState): GroupDetail {
  const myRole = roleIn(g, s.me.id)!
  const open = s.signals.filter((x) => x.groupId === g.id && !x.resolvedAt)
  return {
    id: g.id,
    name: g.name,
    myRole,
    inviteCode: myRole === 'mentor' ? g.inviteCode : undefined,
    members: g.members,
    signals: {
      openReviews: s.reviews.filter((r) => r.request.groupId === g.id && r.request.status === 'open').length,
      openBlockers: open.filter((x) => x.kind === 'blocker').length,
      wantHelp: open.filter((x) => x.kind === 'want_help').length,
      canHelp: open.filter((x) => x.kind === 'can_help').length,
    },
  }
}

export function groupProgress(s: MockState, g: GroupState): MemberProgress[] {
  return g.members.map((m) => ({ userId: m.userId, displayName: m.displayName, role: m.role, topics: progressOf(s, m.userId, true) }))
}

// --- Foco e métricas (FocusController) ------------------------------------------------------

const MINUTE = 60_000

/** Fecha no fim planejado um bloco esquecido aberto, como closeStale no backend. */
export function closeStale(s: MockState, now = Date.now()) {
  for (const b of s.focusBlocks) {
    const plannedEnd = Date.parse(b.startedAt) + b.plannedMinutes * MINUTE
    if (!b.endedAt && now > plannedEnd) b.endedAt = new Date(plannedEnd).toISOString()
  }
}

/** Minutos contados: tempo real limitado ao planejado; pausas não contam. */
function countedMinutes(b: FocusBlock) {
  if (b.kind !== 'focus' || !b.endedAt) return 0
  const real = Math.floor((Date.parse(b.endedAt) - Date.parse(b.startedAt)) / MINUTE)
  return Math.min(real, b.plannedMinutes)
}

const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function mondayOf(d: Date) {
  const m = new Date(d)
  m.setHours(0, 0, 0, 0)
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7))
  return m
}

/** Usa o fuso do navegador, que é o mesmo que o frontend manda em ?tz=. */
export function metrics(s: MockState, weeks = 8, now = new Date()): Metrics {
  closeStale(s, now.getTime())
  const counted = s.focusBlocks
    .map((b) => ({ b, minutes: countedMinutes(b) }))
    .filter((x) => x.minutes >= 1)
  const byHour = Array<number>(24).fill(0)
  const byWeekday = Array<number>(7).fill(0)
  const perTopic = new Map<string, number>()
  for (const { b, minutes } of counted) {
    const d = new Date(b.startedAt)
    byHour[d.getHours()]! += minutes
    byWeekday[(d.getDay() + 6) % 7]! += minutes
    if (b.topicId) perTopic.set(b.topicId, (perTopic.get(b.topicId) ?? 0) + minutes)
  }
  const sorted = counted.map((x) => x.minutes).sort((a, b) => a - b)
  const median = sorted.length === 0 ? 0 : sorted.length % 2 ? sorted[(sorted.length - 1) / 2]! : Math.round((sorted[sorted.length / 2 - 1]! + sorted[sorted.length / 2]!) / 2)

  const thisMonday = mondayOf(now)
  const weekRows = Array.from({ length: weeks }, (_, i) => {
    const start = new Date(thisMonday)
    start.setDate(start.getDate() - (weeks - 1 - i) * 7)
    const end = new Date(start)
    end.setDate(end.getDate() + 7)
    const inWeek = counted.filter((x) => {
      const t = Date.parse(x.b.startedAt)
      return t >= start.getTime() && t < end.getTime()
    })
    return { weekStart: localDate(start), minutes: inWeek.reduce((sum, x) => sum + x.minutes, 0), blocks: inWeek.length }
  })

  const first = counted.map((x) => x.b.startedAt).sort()[0]
  return {
    totalMinutes: sorted.reduce((a, b) => a + b, 0),
    focusBlocks: counted.length,
    medianBlockMinutes: median,
    firstFocusAt: first,
    thisWeekMinutes: weekRows.at(-1)?.minutes ?? 0,
    weeks: weekRows,
    byHour,
    byWeekday,
    topics: [...perTopic].map(([topicId, minutes]) => ({ topicId, minutes })).sort((a, b) => b.minutes - a.minutes),
  }
}

export function calendar(s: MockState, year: number | null, now = new Date()): FocusCalendar {
  closeStale(s, now.getTime())
  const today = localDate(now)
  let from: string
  let to: string
  if (year) {
    from = `${year}-01-01`
    to = `${year}-12-31`
  } else {
    const start = mondayOf(now)
    start.setDate(start.getDate() - 52 * 7)
    from = localDate(start)
    to = today
  }
  const perDay = new Map<string, number>()
  const years = new Set<number>([now.getFullYear()])
  for (const b of s.focusBlocks) {
    const minutes = countedMinutes(b)
    if (minutes < 1) continue
    const day = localDate(new Date(b.startedAt))
    years.add(Number(day.slice(0, 4)))
    if (day >= from && day <= to) perDay.set(day, (perDay.get(day) ?? 0) + minutes)
  }
  return {
    year,
    from,
    to,
    days: [...perDay].map(([date, minutes]) => ({ date, minutes })).sort((a, b) => a.date.localeCompare(b.date)),
    years: [...years].sort((a, b) => a - b),
  }
}

// --- Painel pessoal (DashboardController) -------------------------------------------------

/** Eventos da própria pessoa desde `from` (ISO), do mais novo ao mais velho, no máximo 500. */
function activityEvents(s: MockState, from: string): ActivityEvent[] {
  const since = (iso?: string) => Boolean(iso && iso >= from)
  const events: ActivityEvent[] = []
  for (const e of s.resourceEvents) {
    if (since(e.createdAt)) events.push({ type: e.kind === 'opened' ? 'resource_opened' : 'resource_finished', at: e.createdAt, topicId: e.topicId, refId: e.resourceId })
  }
  for (const a of s.attempts) {
    if (since(a.startedAt)) events.push({ type: 'attempt_started', at: a.startedAt, topicId: a.topicId, refId: a.id })
    // O mock não guarda submitted_at: o envio é a última atualização de uma tentativa enviada.
    if (a.status === 'submitted' && since(a.updatedAt)) events.push({ type: 'attempt_submitted', at: a.updatedAt, topicId: a.topicId, refId: a.id })
  }
  for (const e of s.evidence) {
    if (e.userId === s.me.id && since(e.createdAt)) events.push({ type: 'evidence_created', at: e.createdAt, topicId: e.topicId, refId: e.id })
  }
  for (const a of s.assessments) {
    if (since(a.createdAt)) events.push({ type: 'self_assessed', at: a.createdAt, topicId: a.topicId, refId: a.id })
  }
  for (const r of s.reviews) {
    if (r.request.requesterId !== s.me.id) continue
    for (const f of r.feedback) {
      if (f.authorId === s.me.id || !since(f.createdAt)) continue
      events.push({ type: f.verdict === 'accepted' ? 'review_accepted' : 'feedback_received', at: f.createdAt, topicId: r.request.topicId, refId: r.request.id })
    }
  }
  for (const b of s.focusBlocks) {
    if (b.kind === 'focus' && b.endedAt && since(b.endedAt) && Date.parse(b.endedAt) - Date.parse(b.startedAt) >= MINUTE) {
      events.push({ type: 'focus_completed', at: b.endedAt, topicId: b.topicId, refId: b.id })
    }
  }
  return events.sort((a, b) => b.at.localeCompare(a.at) || a.type.localeCompare(b.type)).slice(0, 500)
}

/** O estado como era antes de `from`: só registros anteriores e revisões aceitas antes. */
function stateBefore(s: MockState, from: string): MockState {
  return {
    ...s,
    resourceEvents: s.resourceEvents.filter((e) => e.createdAt < from),
    attempts: s.attempts
      .filter((a) => a.startedAt < from)
      .map((a) => (a.status === 'submitted' && a.updatedAt >= from ? { ...a, status: 'in_progress' as const } : a)),
    evidence: s.evidence.filter((e) => e.createdAt < from),
    assessments: s.assessments.filter((a) => a.createdAt < from),
    reviews: s.reviews.map((r) => {
      const acceptedAt = r.feedback.find((f) => f.verdict === 'accepted')?.createdAt
      return r.request.status === 'accepted' && (!acceptedAt || acceptedAt >= from)
        ? { ...r, request: { ...r.request, status: 'open' as const } }
        : r
    }),
  }
}

/** Janela de `days` dias locais terminando hoje, no fuso do navegador (o mesmo do ?tz=). */
export function activity(s: MockState, days: number, tz: string, now = new Date()): Activity {
  closeStale(s, now.getTime())
  const window = Math.min(90, Math.max(1, days))
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (window - 1))
  const from = start.toISOString()
  const events = activityEvents(s, from)
  const latest = new Map<string, string>()
  for (const e of events) if (e.topicId && !latest.has(e.topicId)) latest.set(e.topicId, e.at)
  const nowProgress = progressOf(s, s.me.id)
  const before = progressOf(stateBefore(s, from), s.me.id)
  const topicIds = [...latest].sort((a, b) => b[1].localeCompare(a[1]) || a[0].localeCompare(b[0])).map(([id]) => id)
  return {
    days: window,
    tz,
    from,
    events,
    topics: topicIds.map((topicId) => ({
      topicId,
      statusAtStart: (before[topicId] ?? emptyProgress(topicId)).status,
      statusNow: (nowProgress[topicId] ?? emptyProgress(topicId)).status,
    })),
  }
}

const PRACTICING_OR_ABOVE = new Set<ProgressStatus>(['practicing', 'evidence', 'demonstrated'])

/** Mesma ordem do backend: tentativas sem evidência, evidências sem revisão, tópicos sem autoavaliação. */
export function studyGaps(s: MockState): StudyGap[] {
  const mine = s.evidence.filter((e) => e.userId === s.me.id)
  const attempts = s.attempts
    .filter((a) => a.status === 'submitted' && !mine.some((e) => e.attemptId === a.id))
    .sort(byDateDesc((a) => a.updatedAt))
    .map((a): StudyGap => ({ kind: 'attempt_without_evidence', topicId: a.topicId, refId: a.id }))
  const reviewed = new Set(s.reviews.map((r) => r.request.evidenceId))
  const evidence =
    s.me.groups.length === 0
      ? []
      : mine
          .filter((e) => !reviewed.has(e.id))
          .sort(byDateDesc((e) => e.createdAt))
          .map((e): StudyGap => ({ kind: 'evidence_without_review', topicId: e.topicId, refId: e.id }))
  const noSelf = Object.values(progressOf(s, s.me.id))
    .filter((p) => PRACTICING_OR_ABOVE.has(p.status) && p.selfLevel === undefined)
    .map((p) => p.topicId)
    .sort()
    .map((topicId): StudyGap => ({ kind: 'no_self_assessment', topicId }))
  return [...attempts, ...evidence, ...noSelf]
}
