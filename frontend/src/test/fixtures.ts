import type {
  ContinueView,
  Course,
  Metrics,
  GroupDetail,
  Me,
  Policies,
  Resource,
  Roadmap,
  TopicPage,
  TopicWorkspace,
} from '../api/types'

export const me: Me = {
  id: 'u-lia',
  email: 'lia@example.test',
  displayName: 'Lia',
  weeklyMode: 'compact',
  locale: 'pt-BR',
  groups: [{ id: 'g1', name: 'Fundamentos', role: 'learner' }],
}

export const areas: Roadmap['areas'] = [
  { id: 'cs', title: 'Ciência da Computação', description: 'Como a máquina e o software funcionam.' },
  { id: 'se', title: 'Engenharia de Software', description: 'Construir e operar sistemas.' },
  { id: 'cyber', title: 'Cybersecurity', description: 'Defesa e ataque autorizados.' },
]

export const roadmap: Roadmap = {
  areas,
  stages: [
    { id: 's01-tools', order: 1, kind: 'core', title: 'Ferramentas e execução', summary: 'Terminal e Git.', area: 'cs', status: 'authored', dependsOn: [], mathThreads: [], crossCutting: [] },
    { id: 's03-c-compilation', order: 3, kind: 'core', title: 'C e compilação', summary: 'Do fonte ao executável.', area: 'cs', status: 'authored', dependsOn: ['s01-tools'], mathThreads: [], crossCutting: [] },
    { id: 's07-operating-systems', order: 7, kind: 'core', title: 'Sistemas operacionais', summary: 'Processos e syscalls.', area: 'cs', status: 'planned', dependsOn: ['s03-c-compilation'], mathThreads: [], crossCutting: [] },
    { id: 'b-frontend', order: 101, kind: 'branch', title: 'Ramo: fundamentos de frontend', summary: 'HTML, CSS, JS.', area: 'se', status: 'planned', dependsOn: ['s01-tools'], mathThreads: [], crossCutting: [] },
    // Red e Blue: ramos separados da área cyber, nunca dependem um do outro.
    { id: 'b-red-team', order: 113, kind: 'branch', title: 'Ramo: ataque autorizado', summary: 'Escopo, IDOR e autenticação em lab local.', area: 'cyber', team: 'red', status: 'authored', dependsOn: ['s07-operating-systems'], mathThreads: [], crossCutting: [] },
    { id: 'b-blue-team', order: 114, kind: 'branch', title: 'Ramo: detecção e resposta', summary: 'Logs, alertas e resposta a incidente.', area: 'cyber', team: 'blue', status: 'authored', dependsOn: ['s07-operating-systems'], mathThreads: [], crossCutting: [] },
  ],
  topics: [
    { id: 'terminal-shell', stage: 's01-tools', title: 'Terminal e shell', status: 'authored', objective: 'Usar o shell.', prerequisites: [], related: [] },
    { id: 'compilation-pipeline', stage: 's03-c-compilation', title: 'O pipeline de compilação', status: 'authored', objective: 'Separar cada etapa.', prerequisites: ['terminal-shell'], related: [] },
    { id: 'processes-syscalls', stage: 's07-operating-systems', title: 'Processos e syscalls', status: 'planned', objective: 'fork, exec e wait.', prerequisites: ['compilation-pipeline'], related: [] },
    { id: 'semantic-html-accessibility', stage: 'b-frontend', title: 'HTML semântico e acessibilidade', status: 'planned', objective: 'Estruturar páginas.', prerequisites: ['terminal-shell'], related: [] },
    { id: 'idor-local-lab', stage: 'b-red-team', title: 'IDOR em lab local', status: 'authored', objective: 'Achar autorização por objeto quebrada.', prerequisites: ['processes-syscalls'], related: ['auth-log-triage'] },
    { id: 'auth-log-triage', stage: 'b-blue-team', title: 'Triagem de logs de autenticação', status: 'authored', objective: 'Ler logs de login e separar ruído de ataque.', prerequisites: ['processes-syscalls'], related: ['idor-local-lab'] },
  ],
}

export const resource: Resource = {
  id: 'gcc-overall-options',
  title: 'Overall Options (Using the GNU Compiler Collection)',
  author: 'GNU Project',
  url: 'https://gcc.gnu.org/onlinedocs/gcc/Overall-Options.html',
  language: 'en',
  format: 'documentation',
  difficulty: 'intermediate',
  topics: ['compilation-pipeline'],
  prerequisites: [],
  why: 'Documentação oficial das opções -E, -S, -c e -o.',
  section: '-E · -S · -c · -o',
  access: 'free',
  priority: 'core',
  verification: { status: 'verified', checkedOn: '2026-10-18' },
}

export const pendingResource: Resource = {
  ...resource,
  id: 'teach-yourself-cs-pt',
  title: 'TeachYourselfCS-PT (tradução comunitária)',
  author: 'Clemens Schrage (tradução)',
  url: 'https://github.com/Clemensss/TeachYourselfCS-PT/blob/master/TeachYourselfCS-PT.md',
  language: 'pt-BR',
  format: 'article',
  difficulty: 'intro',
  topics: ['terminal-shell'],
  section: undefined,
  priority: 'optional',
  verification: { status: 'pending', note: 'Conteúdo ainda não aberto.' },
}

export const topicPage: TopicPage = {
  topic: {
    id: 'compilation-pipeline',
    stage: 's03-c-compilation',
    title: 'O pipeline de compilação',
    status: 'authored',
    objective: 'Separar e observar cada etapa.',
    whyItMatters: 'Distinguir erro de compilação de erro de linking economiza horas.',
    prerequisites: ['terminal-shell'],
    related: [],
    mathThreads: [],
    explanation: 'Compilar não é executar.',
    misconceptions: [{ claim: 'Compilar também executa.', correction: 'Compilar produz um arquivo.' }],
    resources: { start: 'gcc-overall-options', deeper: [], videos: [] },
    exercise: {
      id: 'ex-pipeline-stages',
      title: 'Parar em cada etapa',
      prediction: 'Para cada comando (`-E`, `-c`), escreva que arquivo será gerado.',
      steps: ['Escreva soma.c.', 'Gere cada etapa.'],
      checks: ['Você explica o tipo de cada arquivo.'],
    },
    experiment: { title: 'Comparar níveis de otimização', steps: ['Gere assembly com -O0 e -O2.'], observe: ['Quantas instruções.'] },
    reflectionQuestions: ['Como distinguir erro de compilação de linking?'],
    completionCriteria: ['Gera e identifica os arquivos de todas as etapas.'],
    evidencePrompts: ['Comandos de cada etapa com a saída de file e nm.'],
    firstAction: 'Rode `gcc -c hello.c` e `file hello.o`.',
    kit: [
      { term: 'gcc -Wall -Wextra -o prog prog.c', use: 'Compilar e linkar com avisos ligados.' },
      { term: './prog; echo $?', use: 'Executar e ver o exit code.' },
      { term: 'gcc -c arquivo.c', use: 'Compilar sem linkar, gerando um `.o`.' },
    ],
    deepDive: [
      { title: 'Link-time optimization (LTO)', why: 'Quando precisar otimizar entre arquivos em builds de produção.', resource: 'gcc-overall-options' },
      { title: 'Formato ELF por dentro', why: 'Ao depurar loaders, símbolos ou binários estranhos.' },
    ],
  },
  stage: roadmap.stages[1]!,
  startResource: resource,
  deeperResources: [],
  videos: [],
  deepDiveResources: [resource],
  books: [],
  moreVideos: [],
  moreResources: [],
  prerequisites: [roadmap.topics[0]!],
  unlocks: [roadmap.topics[2]!],
  related: [],
  projects: [{ id: 'c-task-cli', title: 'CLI de tarefas em C', status: 'authored', cumulative: false, track: 'lab', milestoneCount: 6, minutes: 250, question: 'Como...', topics: ['compilation-pipeline'] }],
}

export const emptyWorkspace: TopicWorkspace = {
  progress: { topicId: 'compilation-pipeline', status: 'not_started', resourcesOpened: 0, resourcesFinished: 0, attempts: 0, submittedAttempts: 0, evidence: 0, sharedEvidence: 0, acceptedReviews: 0 },
  missingPrerequisites: [{ topicId: 'terminal-shell', title: 'Terminal e shell', status: 'not_started', objective: 'Usar o shell.', firstAction: 'Rode echo $PATH.' }],
  resourceEvents: [],
  attempts: [],
  evidence: [],
  selfAssessments: [],
  notes: [],
}

export const continueView: ContinueView = {
  nextAction: { kind: 'start_topic', text: 'Rode echo $PATH e conte os diretórios.', topicId: 'terminal-shell' },
  suggestedTopic: { topicId: 'terminal-shell', title: 'Terminal e shell', reason: 'Pré-requisitos com base suficiente e ainda não iniciado.' },
  changesRequested: [],
  recentFeedback: [],
  reviewsToGive: 0,
  weeklyMode: { id: 'compact', title: 'Compacto', time: 'Cerca de 90 minutos por semana', description: 'Um ciclo curto.', completesMilestones: true },
}

export const policies: Policies = {
  learningLoop: [
    { id: 'question', title: 'Pergunta', description: 'Formule o que quer entender.' },
    { id: 'prediction', title: 'Previsão', description: 'Escreva o que espera.' },
  ],
  aiPolicy: [{ id: 'foundations', title: 'Fundamentos (etapas 1–8)', allowed: ['Pedir explicação.'], expectations: ['Tente manualmente antes.'] }],
  weeklyModes: [
    { id: 'survival', title: 'Sobrevivência', time: 'Duas sessões de 25 minutos', description: 'Mantém o contato.', completesMilestones: true },
    { id: 'compact', title: 'Compacto', time: 'Cerca de 90 minutos por semana', description: 'Um ciclo curto.', completesMilestones: true },
    { id: 'rescue', title: 'Resgate excepcional', time: '10 minutos', description: 'Rode algo e deixe uma nota.', completesMilestones: false },
  ],
  sessionTemplate: [
    { title: 'Recordar e prever', minutes: 5, description: 'Releia sua nota.' },
    { title: 'Evidência e próxima ação', minutes: 3, description: 'Registre.' },
  ],
  sessionRoles: [{ id: 'author', title: 'Autor(a)', description: 'Explica a implementação.' }],
  selfAssessmentLevels: [
    { level: 0, title: 'Ainda não comecei', description: '' },
    { level: 1, title: 'Reconheço', description: '' },
    { level: 2, title: 'Explico', description: '' },
    { level: 3, title: 'Implemento', description: '' },
    { level: 4, title: 'Depuro e ensino', description: '' },
  ],
  recordKinds: ['Consumo de recurso: não demonstra domínio.'],
  practiceMethod: {
    title: 'Prática deliberada — copiar, quebrar, modificar, reescrever',
    summary: 'Redigite código bom antes de inventar do zero.',
    steps: [
      { id: 'retype', title: 'Redigitar à mão', description: 'Sem colar.' },
      { id: 'rewrite', title: 'Reescrever de memória', description: 'Dias depois.' },
    ],
    sources: [{ title: '[Akitando] #69', url: 'https://akitaonrails.com/2019/12/11/x/', quote: 'Crie um novo diretório e redigite tudo do zero de novo.' }],
    caveats: ['Redigitar não é colar.'],
  },
}

export const group: GroupDetail = {
  id: 'g1',
  name: 'Fundamentos',
  myRole: 'learner',
  members: [
    { userId: 'u-gabriel', displayName: 'Gabriel', role: 'mentor' },
    { userId: 'u-lia', displayName: 'Lia', role: 'learner' },
  ],
  signals: { openReviews: 1, openBlockers: 1, wantHelp: 0, canHelp: 0 },
}

export const emptyMetrics: Metrics = {
  totalMinutes: 0,
  focusBlocks: 0,
  medianBlockMinutes: 0,
  thisWeekMinutes: 0,
  weeks: [],
  byHour: Array(24).fill(0),
  byWeekday: Array(7).fill(0),
  topics: [],
}

/** Curso completo aberto, verificado, cobrindo o pipeline de compilação (etapa 3). */
export const course: Course = {
  id: 'cs50x',
  title: 'CS50x: Introduction to Computer Science',
  institution: 'Harvard',
  platform: 'edx',
  url: 'https://cs50.harvard.edu/x/',
  altUrls: [],
  language: 'en',
  otherLanguages: [],
  formats: ['video'],
  access: 'open',
  certificate: 'paid',
  effort: '11 semanas, 10 a 20 horas por semana',
  prerequisites: [],
  stages: ['s03-c-compilation'],
  topics: ['compilation-pipeline'],
  units: [
    { title: 'Week 1: C', url: 'https://cs50.harvard.edu/x/weeks/1/', topics: ['compilation-pipeline'] },
    { title: 'Week 2: Arrays', topics: [] },
  ],
  why: 'C desde o primeiro dia, com problem sets corrigidos automaticamente.',
  verification: { status: 'verified', checkedOn: '2026-12-01' },
}

/** Roadmap pedido em en sem nenhuma tradução: títulos e objetivos chegam em pt-BR, marcados `missing`. */
export const roadmapMissingEn: Roadmap = {
  ...roadmap,
  stages: roadmap.stages.map((s) => ({ ...s, translation: { lang: 'en', status: 'missing' } })),
  topics: roadmap.topics.map((t) => ({ ...t, translation: { lang: 'en', status: 'missing' } })),
}
