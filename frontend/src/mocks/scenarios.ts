// Cenários do modo mock: estado em memória de uma pessoa (Lia) e do seu grupo, montado a
// partir dos IDs reais do currículo. Datas são relativas a "agora", para a interface sempre
// parecer atual. As respostas da API são derivadas deste estado em derive.ts.
import type {
  Attempt,
  Evidence,
  Feedback,
  FocusBlock,
  HelpSignal,
  Me,
  Member,
  Note,
  ResourceEvent,
  ReviewRequest,
  Role,
  SelfAssessment,
  StudySession,
  Suggestion,
  TeamSessionDetail,
  GroupProjectDetail,
  Topic,
  WeeklyModeId,
} from '../api/types'
import { findProject, findTopic, topicsOfStage } from './curriculum'

export const SCENARIOS = ['vazio', 'meio', 'avancado'] as const
export type ScenarioId = (typeof SCENARIOS)[number]

const STORAGE_KEY = 'studysite.mock.cenario'

/** ?cenario= tem prioridade e fica salvo; sem parâmetro válido, vale o salvo; padrão "meio". */
export function pickScenario(search: string, storage: Pick<Storage, 'getItem' | 'setItem'>): ScenarioId {
  const isScenario = (v: string | null): v is ScenarioId => SCENARIOS.includes(v as ScenarioId)
  const fromUrl = new URLSearchParams(search).get('cenario')
  if (isScenario(fromUrl)) {
    storage.setItem(STORAGE_KEY, fromUrl)
    return fromUrl
  }
  const saved = storage.getItem(STORAGE_KEY)
  return isScenario(saved) ? saved : 'meio'
}

export interface GroupState {
  id: string
  name: string
  inviteCode: string
  members: Member[]
}

export interface ReviewState {
  request: ReviewRequest
  feedback: Feedback[]
}

export interface MockState {
  scenario: ScenarioId
  /** Depois de "Sair", /api/auth/me responde 401 até um novo login. */
  signedOut: boolean
  me: Me
  groups: GroupState[]
  resourceEvents: ResourceEvent[]
  attempts: Attempt[]
  assessments: SelfAssessment[]
  sessions: StudySession[]
  /** Evidências de todas as pessoas do grupo (as dos outros só aparecem se compartilhadas). */
  evidence: Evidence[]
  notes: Note[]
  reviews: ReviewState[]
  /** Blocos de foco da pessoa logada. */
  focusBlocks: FocusBlock[]
  signals: HelpSignal[]
  teamSessions: TeamSessionDetail[]
  groupProjects: GroupProjectDetail[]
  suggestions: Suggestion[]
}

// --- Identificadores e datas -------------------------------------------------------------

/** Primeira letra maiúscula (a previsão do conteúdo pode começar no meio da frase). */
const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

let seq = 0
/** UUID v4 válido e legível; determinístico dentro de um cenário. */
export const mockId = () => `6d6f636b-0000-4000-8000-${(++seq).toString(16).padStart(12, '0')}`

export const LIA = 'a11a0000-0000-4000-8000-000000000001'
export const GABRIEL = 'a11a0000-0000-4000-8000-000000000002'
export const RAFA = 'a11a0000-0000-4000-8000-000000000003'
const GROUP = 'a11a0000-0000-4000-8000-0000000000f1'

const DAY = 86_400_000

/** Instante local "n dias atrás, às hh:mm", em ISO. */
function at(now: Date, daysAgo: number, hour = 19, minute = 0): string {
  const d = new Date(now.getTime() - daysAgo * DAY)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

const plusMinutes = (iso: string, minutes: number) => new Date(Date.parse(iso) + minutes * 60_000).toISOString()

/** PRNG pequeno com semente, para o histórico de foco ser igual a cada carga. */
function random(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// --- Construtores de registros ----------------------------------------------------------

const NAMES: Record<string, string> = { [LIA]: 'Lia', [GABRIEL]: 'Gabriel', [RAFA]: 'Rafa' }

function topic(id: string): Topic {
  const t = findTopic(id)
  if (!t) throw new Error(`Tópico inexistente no currículo: ${id}`)
  return t
}

class Builder {
  readonly s: MockState
  readonly now: Date

  constructor(scenario: ScenarioId, now: Date, weeklyMode: WeeklyModeId) {
    seq = 0
    this.now = now
    this.s = {
      scenario,
      signedOut: false,
      me: { id: LIA, email: 'lia@demo.local', displayName: 'Lia', weeklyMode, locale: 'pt-BR', groups: [] },
      groups: [],
      resourceEvents: [],
      attempts: [],
      assessments: [],
      sessions: [],
      evidence: [],
      notes: [],
      reviews: [],
      focusBlocks: [],
      signals: [],
      teamSessions: [],
      groupProjects: [],
      suggestions: [],
    }
  }

  at(daysAgo: number, hour?: number, minute?: number) {
    return at(this.now, daysAgo, hour, minute)
  }

  group(name: string, members: [string, Role][]) {
    this.s.groups.push({
      id: GROUP,
      name,
      inviteCode: 'FUNDAMENTOS-2026',
      members: members.map(([userId, role]) => ({ userId, displayName: NAMES[userId]!, role })),
    })
    const mine = members.find(([id]) => id === LIA)
    if (mine) this.s.me.groups.push({ id: GROUP, name, role: mine[1] })
  }

  /** Abriu (e talvez terminou) o recurso inicial do tópico. */
  explore(topicId: string, daysAgo: number, finished = false) {
    const t = topic(topicId)
    const resourceId = t.resources?.start
    if (!resourceId) return
    const createdAt = this.at(daysAgo, 20)
    this.s.resourceEvents.push({ id: mockId(), resourceId, topicId, kind: 'opened', createdAt })
    if (finished) {
      this.s.resourceEvents.push({ id: mockId(), resourceId, topicId, kind: 'finished', createdAt: plusMinutes(createdAt, 40) })
    }
  }

  assess(topicId: string, level: number, daysAgo: number, note?: string) {
    this.s.assessments.push({ id: mockId(), topicId, level, note, createdAt: this.at(daysAgo, 21, 30) })
  }

  attempt(topicId: string, daysAgo: number, status: Attempt['status'], notes?: string): Attempt {
    const t = topic(topicId)
    const startedAt = this.at(daysAgo, 19, 10)
    const a: Attempt = {
      id: mockId(),
      topicId,
      exerciseId: t.exercise!.id,
      // Sem rótulo no dado: a tela já mostra "Previsão:".
      prediction: upperFirst(t.exercise!.prediction.replace(/^Antes de rodar, /, '')),
      notes,
      status,
      startedAt,
      updatedAt: plusMinutes(startedAt, status === 'in_progress' ? 50 : 24 * 60),
    }
    this.s.attempts.push(a)
    return a
  }

  evidenceFor(userId: string, topicId: string, daysAgo: number, attemptId?: string, body?: string): Evidence {
    const t = topic(topicId)
    const createdAt = this.at(daysAgo, 21)
    const e: Evidence = {
      id: mockId(),
      userId,
      authorName: NAMES[userId]!,
      groupId: GROUP,
      topicId,
      attemptId,
      kind: 'text',
      title: `${t.exercise!.title}: o que observei`,
      body:
        body ??
        [
          `**Pedido da evidência:** ${t.evidencePrompts[0] ?? t.completionCriteria[0]}`,
          '',
          `- Previsão registrada antes de rodar; ${t.exercise!.checks[0] ?? 'conferi cada passo'}`,
          '- Onde a previsão errou, refiz o passo e anotei a diferença.',
        ].join('\n'),
      aiAssistance: 'Nenhuma.',
      visibility: 'group',
      createdAt,
      updatedAt: createdAt,
    }
    this.s.evidence.push(e)
    return e
  }

  review(e: Evidence, status: ReviewRequest['status'], daysAgo: number, question: string, feedback: Omit<Feedback, 'id' | 'createdAt' | 'authorName'>[] = []) {
    const createdAt = this.at(daysAgo, 21, 15)
    const reviewer = feedback.find((f) => f.authorId !== e.userId)?.authorId
    const fb = feedback.map((f, i) => ({
      ...f,
      id: mockId(),
      authorName: NAMES[f.authorId]!,
      createdAt: plusMinutes(createdAt, (i + 1) * 18 * 60),
    }))
    this.s.reviews.push({
      request: {
        id: mockId(),
        groupId: GROUP,
        evidenceId: e.id,
        evidenceTitle: e.title,
        topicId: e.topicId,
        requesterId: e.userId,
        requesterName: e.authorName,
        reviewerId: reviewer,
        reviewerName: reviewer ? NAMES[reviewer] : undefined,
        question,
        status,
        createdAt,
        updatedAt: fb.at(-1)?.createdAt ?? createdAt,
      },
      feedback: fb,
    })
  }

  /** O ciclo completo: recurso, tentativa enviada, evidência e revisão aceita pelo mentor. */
  demonstrate(userId: string, topicId: string, daysAgo: number) {
    const t = topic(topicId)
    let attemptId: string | undefined
    if (userId === LIA) {
      this.explore(topicId, daysAgo + 3, true)
      attemptId = this.attempt(topicId, daysAgo + 2, 'submitted').id
      this.assess(topicId, 3, daysAgo)
    }
    const e = this.evidenceFor(userId, topicId, daysAgo + 1, attemptId)
    this.review(e, 'accepted', daysAgo + 1, `Isto atende a "${t.completionCriteria[0]}"?`, [
      {
        authorId: GABRIEL,
        authorRole: 'mentor',
        verdict: 'accepted',
        body: `Atende ao critério: ${t.completionCriteria[0]} A previsão anotada antes de rodar mostra o raciocínio.`,
      },
    ])
  }

  /** Blocos de foco de 25 min nos últimos `days` dias, em dias e horários variados. */
  focusHistory(days: number, topicAt: (daysAgo: number) => string, seed: number) {
    const rnd = random(seed)
    for (let d = days; d >= 1; d--) {
      if (rnd() < 0.45) continue
      const blocks = 1 + Math.floor(rnd() * 3)
      const hour = rnd() < 0.25 ? 7 : 19 + Math.floor(rnd() * 3)
      let start = this.at(d, hour, rnd() < 0.5 ? 0 : 30)
      for (let i = 0; i < blocks; i++) {
        const planned = 25
        // Às vezes encerra antes do planejado: o tempo contado é o real.
        const real = rnd() < 0.2 ? 15 + Math.floor(rnd() * 10) : planned
        this.s.focusBlocks.push({ id: mockId(), kind: 'focus', topicId: topicAt(d), plannedMinutes: planned, startedAt: start, endedAt: plusMinutes(start, real) })
        const breakStart = plusMinutes(start, real)
        this.s.focusBlocks.push({ id: mockId(), kind: 'break', plannedMinutes: 5, startedAt: breakStart, endedAt: plusMinutes(breakStart, 5) })
        start = plusMinutes(breakStart, 5)
      }
    }
  }
}

// --- Cenários ------------------------------------------------------------------------------

function vazio(now: Date): MockState {
  const b = new Builder('vazio', now, 'compact')
  // Conta nova, sem grupo. O grupo existe só para o convite FUNDAMENTOS-2026 funcionar.
  b.group('Fundamentos', [[GABRIEL, 'mentor']])
  return b.s
}

const ids = (stage: string) => topicsOfStage(stage).map((t) => t.id)

function meio(now: Date): MockState {
  const b = new Builder('meio', now, 'compact')
  b.group('Fundamentos', [
    [GABRIEL, 'mentor'],
    [LIA, 'learner'],
  ])

  // Etapa 1 inteira demonstrada; etapa 2 quase; etapa 3 em andamento.
  ids('s01-tools').forEach((id, i) => b.demonstrate(LIA, id, 62 - i * 6))
  b.demonstrate(LIA, 'binary-hexadecimal', 34)
  b.demonstrate(LIA, 'text-encoding', 27)

  // Feedback com mudanças pedidas, esperando resposta.
  b.explore('integer-representation-overflow', 22, true)
  const overflowAttempt = b.attempt('integer-representation-overflow', 21, 'submitted')
  const overflow = b.evidenceFor(
    LIA,
    'integer-representation-overflow',
    19,
    overflowAttempt.id,
    [
      'Tabela com `INT_MAX + 1` em `int32_t` e `uint32_t`, compilada com `-fsanitize=undefined`.',
      '',
      '- `uint32_t`: dá a volta para 0, como previsto.',
      '- `int32_t`: o sanitizer acusou *signed integer overflow*.',
    ].join('\n'),
  )
  b.review(overflow, 'changes_requested', 19, 'A explicação do caso com sinal está correta?', [
    {
      authorId: GABRIEL,
      authorRole: 'mentor',
      verdict: 'changes_requested',
      body: 'A tabela está boa. Falta explicar **por que** o caso com sinal é comportamento indefinido e não "dar a volta": mostre o que o `-O2` faz com um `if (x + 1 < x)`.',
    },
  ])
  b.assess('floating-point', 2, 12, 'Entendo a representação; ainda erro ao prever arredondamentos.')
  b.explore('floating-point', 13)

  // Etapa 3: evidência aguardando revisão e tentativa em andamento.
  b.explore('c-types-functions', 10, true)
  const calc = b.attempt('c-types-functions', 9, 'submitted')
  const calcEvidence = b.evidenceFor(LIA, 'c-types-functions', 6, calc.id)
  b.review(calcEvidence, 'open', 6, 'Os exit codes da calculadora estão bem documentados?')

  b.explore('compilation-pipeline', 4, true)
  b.attempt(
    'compilation-pipeline',
    2,
    'in_progress',
    '`file soma.i` diz *C source*; `soma.s` é assembly em texto. Falta o passo do `nm`.',
  )
  b.explore('c-arrays-structs', 1)

  const session = b.at(1, 20)
  b.s.sessions.push({
    id: mockId(),
    mode: 'compact',
    topicId: 'compilation-pipeline',
    startedAt: session,
    endedAt: plusMinutes(session, 55),
    summary: 'Gerei `.i` e `.s` e conferi com `file`.',
    restartNote: 'Parei antes do `nm soma.o`; a previsão para o `.o` já está anotada.',
    nextAction: 'Rodar `gcc -c soma.c` e listar os símbolos com `nm soma.o`.',
  })

  b.s.notes.push(
    {
      id: mockId(),
      userId: LIA,
      authorName: 'Lia',
      topicId: 'compilation-pipeline',
      title: 'Pipeline: o que cada etapa gera',
      body: '- `-E`: código pré-processado (`.i`)\n- `-S`: assembly (`.s`)\n- `-c`: objeto (`.o`), ainda sem linking',
      visibility: 'private',
      createdAt: b.at(3),
      updatedAt: b.at(2),
    },
    {
      id: mockId(),
      userId: LIA,
      authorName: 'Lia',
      groupId: GROUP,
      topicId: 'integer-representation-overflow',
      title: 'Overflow com sinal não "dá a volta"',
      body: 'Com sinal é **comportamento indefinido**: o compilador pode assumir que nunca acontece.',
      visibility: 'group',
      createdAt: b.at(18),
      updatedAt: b.at(18),
    },
  )

  b.s.signals.push(
    {
      id: mockId(),
      groupId: GROUP,
      userId: LIA,
      displayName: 'Lia',
      topicId: 'compilation-pipeline',
      kind: 'blocker',
      body: 'Não entendi por que `nm` marca `printf` com `U` no `.o`.',
      createdAt: b.at(1, 21),
    },
    {
      id: mockId(),
      groupId: GROUP,
      userId: GABRIEL,
      displayName: 'Gabriel',
      topicId: 'linking-object-files',
      kind: 'can_help',
      body: 'Posso fazer uma sessão curta sobre símbolos e relocação.',
      createdAt: b.at(3, 12),
    },
  )

  teamSessions(b, 'linking-object-files', 'processes-streams-exit-codes')
  groupProject(b, 'c-task-cli', 16, ['done', 'in_progress'])

  b.focusHistory(70, (d) => (d <= 7 ? 'compilation-pipeline' : d <= 14 ? 'c-types-functions' : d <= 30 ? 'integer-representation-overflow' : d <= 45 ? 'text-encoding' : 'git-fundamentals'), 7)
  return b.s
}

function avancado(now: Date): MockState {
  const b = new Builder('avancado', now, 'standard')
  b.group('Fundamentos', [
    [GABRIEL, 'mentor'],
    [LIA, 'learner'],
    [RAFA, 'learner'],
  ])

  const core = ['s01-tools', 's02-data-machine', 's03-c-compilation', 's04-memory-runtime', 's05-algorithms-basics', 's06-trees-hashing-graphs']
  const done = core.flatMap(ids)
  done.forEach((id, i) => b.demonstrate(LIA, id, 320 - i * 10))

  // Etapa 7: uma evidência aguardando revisão e uma tentativa em andamento.
  b.explore('processes-syscalls', 12, true)
  const fork = b.attempt('processes-syscalls', 11, 'submitted')
  b.review(b.evidenceFor(LIA, 'processes-syscalls', 8, fork.id), 'open', 8, 'O diagrama de fork/exec/wait está correto?')
  b.explore('file-descriptors', 4, true)
  b.attempt('file-descriptors', 2, 'in_progress', 'O `dup2` antes do `exec` redireciona a saída do filho.')
  b.assess('file-descriptors', 2, 2)

  // Rafa está duas etapas atrás e pede revisão: aparece em "para revisar".
  ids('s01-tools').forEach((id, i) => b.demonstrate(RAFA, id, 90 - i * 7))
  b.review(b.evidenceFor(RAFA, 'binary-hexadecimal', 3), 'open', 3, 'As conversões de base estão certas?')

  teamSessions(b, 'signals', 'searching-sorting')
  groupProject(b, 'mini-shell', 30, ['done', 'done', 'done', 'in_progress'])
  // Cada tópico ocupou uns 10 dias, na mesma ordem das demonstrações.
  const stageOf = (d: number) => done[Math.min(done.length - 1, Math.max(0, Math.floor((330 - d) / 10)))]!
  b.focusHistory(330, (d) => (d <= 12 ? 'processes-syscalls' : stageOf(d)), 11)
  return b.s
}

function teamSessions(b: Builder, upcomingTopic: string, pastTopic: string) {
  const past = findTopic(pastTopic)!
  const next = findTopic(upcomingTopic)!
  const pastId = mockId()
  const nextId = mockId()
  const base = { groupId: GROUP, createdBy: GABRIEL }
  b.s.teamSessions.push(
    {
      session: {
        ...base,
        id: pastId,
        title: `Revisão em dupla: ${past.title}`,
        scheduledFor: b.at(14, 19),
        topicId: pastTopic,
        agenda: `- Cada pessoa explica o exercício "${past.exercise!.title}"\n- Um erro comum: ${past.misconceptions[0]?.claim ?? 'a definir'}`,
        findings: past.misconceptions[0]?.correction ?? '',
        nextSteps: 'Cada pessoa registra a evidência e pede revisão até sexta.',
        createdAt: b.at(20, 10),
        updatedAt: b.at(14, 21),
      },
      roles: [
        { userId: LIA, displayName: 'Lia', role: 'author', contribution: 'Mostrei a tabela de exit codes do meu script.' },
        { userId: GABRIEL, displayName: 'Gabriel', role: 'challenger', contribution: 'Perguntei o que acontece com `set -e` dentro de um pipe.' },
      ],
    },
    {
      session: {
        ...base,
        id: nextId,
        title: next.title,
        scheduledFor: b.at(-5, 19),
        topicId: upcomingTopic,
        agenda: `Objetivo: ${next.objective}`,
        findings: '',
        nextSteps: '',
        createdAt: b.at(2, 9),
        updatedAt: b.at(2, 9),
      },
      roles: [],
    },
  )
}

function groupProject(b: Builder, projectId: string, daysAgo: number, statuses: ('done' | 'in_progress')[]) {
  const project = findProject(projectId)!
  const id = mockId()
  b.s.groupProjects.push({
    groupProject: { id, groupId: GROUP, projectId, startedBy: GABRIEL, createdAt: b.at(daysAgo, 10) },
    project,
    milestones: statuses.map((status, i) => ({
      milestoneId: project.milestones[i]!.id,
      status,
      updatedBy: i % 2 === 0 ? LIA : GABRIEL,
      updatedByName: i % 2 === 0 ? 'Lia' : 'Gabriel',
      updatedAt: b.at(Math.max(1, daysAgo - (i + 1) * 4), 20),
    })),
    contributions: [],
  })
}

export function createMockState(scenario: ScenarioId, now = new Date()): MockState {
  switch (scenario) {
    case 'vazio':
      return vazio(now)
    case 'meio':
      return meio(now)
    case 'avancado':
      return avancado(now)
  }
}
