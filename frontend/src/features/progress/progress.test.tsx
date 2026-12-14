import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { Evidence, Metrics } from '../../api/types'
import { continueView, emptyMetrics, roadmapMissingEn } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const byHour = Array(24).fill(0)
byHour[9] = 300
byHour[21] = 100
const byWeekday = [50, 400, 60, 0, 0, 100, 0]

const metrics: Metrics = {
  totalMinutes: 610,
  focusBlocks: 22,
  medianBlockMinutes: 25,
  firstFocusAt: '2026-09-01T12:00:00Z',
  thisWeekMinutes: 95,
  weeks: ['2026-08-24', '2026-08-31', '2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05', '2026-10-12'].map(
    (weekStart, i) => ({ weekStart, minutes: i === 7 ? 95 : i * 10, blocks: i }),
  ),
  byHour,
  byWeekday,
  topics: [{ topicId: 'compilation-pipeline', minutes: 200 }],
}

const repo: Evidence = {
  id: 'e1', userId: 'u-lia', authorName: 'Lia', topicId: 'compilation-pipeline', kind: 'repository',
  title: 'CLI de tarefas em C', body: '', url: 'https://example.test/tasks', visibility: 'private',
  createdAt: '2026-10-10T10:00:00Z', updatedAt: '2026-10-10T10:00:00Z',
}

function setup(m: Metrics = metrics, evidence: Evidence[] = [repo], locale?: 'en') {
  server.use(...signedIn(locale ? { locale } : {}))
  server.use(
    http.get('/api/me/metrics', () => HttpResponse.json(m)),
    http.get('/api/me/evidence', () => HttpResponse.json(evidence)),
    http.get('/api/me/study-sessions', () => HttpResponse.json([])),
  )
}

describe('meu progresso', () => {
  it('mostra quanto você estudou, no total, nesta semana e semana a semana', async () => {
    setup()
    renderApp('/progresso')
    const time = await screen.findByRole('region', { name: 'Tempo estudado' })
    expect(within(time).getByText('10h10')).toBeInTheDocument()
    expect(within(time).getByText('1h35')).toBeInTheDocument()
    expect(within(time).getByText(/22 blocos/)).toBeInTheDocument()
    const weeks = within(time).getByRole('list', { name: 'Minutos por semana' })
    expect(within(weeks).getAllByRole('listitem')).toHaveLength(8)
    expect(within(weeks).getByText('semana de 12/10: 1h35')).toBeInTheDocument()
  })

  it('descreve o seu padrão sem falar em sequência de dias', async () => {
    setup()
    renderApp('/progresso')
    const pattern = await screen.findByRole('region', { name: 'Seu padrão' })
    expect(within(pattern).getByText('25 min')).toBeInTheDocument()
    expect(within(pattern).getByText('por volta das 9h')).toBeInTheDocument()
    expect(within(pattern).getByText('terça-feira')).toBeInTheDocument()
    expect(screen.queryByText(/sequência|dias seguidos|streak/i)).not.toBeInTheDocument()
  })

  it('mostra de onde você saiu, onde está e o próximo passo', async () => {
    setup()
    renderApp('/progresso')
    const journey = await screen.findByRole('region', { name: 'Do ponto A ao ponto B' })
    expect(within(journey).getByText(/Começou em/)).toBeInTheDocument()
    expect(within(journey).getByText(/Ferramentas e execução/)).toBeInTheDocument()
    const next = within(journey).getByRole('link', { name: /Terminal e shell/ })
    expect(next).toHaveAttribute('href', '/topicos/terminal-shell')
  })

  it('o próximo passo mostra código inline em vez de crases', async () => {
    setup()
    server.use(
      http.get('/api/me/continue', () =>
        HttpResponse.json({ ...continueView, nextAction: { kind: 'start_topic', text: 'Rode `echo $PATH` e conte.', topicId: 'terminal-shell' } }),
      ),
    )
    renderApp('/progresso')
    const journey = await screen.findByRole('region', { name: 'Do ponto A ao ponto B' })
    expect(await within(journey).findByText('echo $PATH', { selector: 'code' })).toBeInTheDocument()
    expect(within(journey).queryByText(/`/)).not.toBeInTheDocument()
  })

  it('lista o que você já construiu e o tempo por tópico', async () => {
    setup()
    renderApp('/progresso')
    const built = await screen.findByRole('region', { name: 'O que você já construiu' })
    expect(await within(built).findByRole('link', { name: 'CLI de tarefas em C' })).toHaveAttribute('href', 'https://example.test/tasks')
    const topics = screen.getByRole('region', { name: 'Tempo por tópico' })
    expect(within(topics).getByText('O pipeline de compilação')).toBeInTheDocument()
    expect(within(topics).getByText('3h20')).toBeInTheDocument()
  })

  it('mostra o progresso por etapa do núcleo com tópicos demonstrados sobre o total', async () => {
    setup()
    server.use(
      http.get('/api/me/progress', () =>
        HttpResponse.json({
          'terminal-shell': {
            topicId: 'terminal-shell', status: 'demonstrated', resourcesOpened: 1, resourcesFinished: 1, attempts: 1,
            submittedAttempts: 1, evidence: 1, sharedEvidence: 1, acceptedReviews: 1,
          },
        }),
      ),
    )
    renderApp('/progresso')
    const panel = await screen.findByRole('region', { name: 'Progresso por etapa' })
    const tools = within(panel).getByRole('progressbar', { name: /Ferramentas e execução/ })
    await waitFor(() => expect(tools).toHaveAttribute('aria-valuenow', '1'))
    expect(tools).toHaveAttribute('aria-valuemax', '1')
    expect(within(panel).getByRole('progressbar', { name: /C e compilação/ })).toHaveAttribute('aria-valuenow', '0')
    expect(within(panel).queryByText(/Ramo: fundamentos de frontend/)).not.toBeInTheDocument()
  })

  it('sem blocos ainda, convida a usar o pomodoro no topo da página', async () => {
    setup(emptyMetrics, [])
    renderApp('/progresso')
    const time = await screen.findByRole('region', { name: 'Tempo estudado' })
    expect(within(time).getByText('Nenhum bloco de foco ainda')).toBeInTheDocument()
    expect(within(time).getByText(/“Iniciar foco”, no topo da página/)).toBeInTheDocument()
    expect(within(time).queryByText(/canto da tela/)).not.toBeInTheDocument()
  })

  it('a semana atual tem o rótulo visível "esta semana", não só a cor', async () => {
    setup()
    renderApp('/progresso')
    const time = await screen.findByRole('region', { name: 'Tempo estudado' })
    const weeks = within(time).getByRole('list', { name: 'Minutos por semana' })
    const items = within(weeks).getAllByRole('listitem')
    expect(within(items.at(-1)!).getByText('esta semana')).toBeVisible()
    expect(within(items[0]!).queryByText('esta semana')).not.toBeInTheDocument()
  })

  it('o título não repete "progresso" num eyebrow acima do h1', async () => {
    setup()
    renderApp('/progresso')
    expect(await screen.findByRole('heading', { level: 1, name: 'Meu progresso' })).toBeInTheDocument()
    expect(screen.queryByText('progresso', { exact: true })).not.toBeInTheDocument()
  })

  it('iniciado aparece em texto na etapa, não só na barra clara', async () => {
    setup()
    server.use(
      http.get('/api/me/progress', () =>
        HttpResponse.json({
          'compilation-pipeline': {
            topicId: 'compilation-pipeline', status: 'practicing', resourcesOpened: 1, resourcesFinished: 0, attempts: 1,
            submittedAttempts: 0, evidence: 0, sharedEvidence: 0, acceptedReviews: 0,
          },
        }),
      ),
    )
    renderApp('/progresso')
    const panel = await screen.findByRole('region', { name: 'Progresso por etapa' })
    expect(await within(panel).findByText('1 iniciado')).toBeInTheDocument()
    expect(within(panel).getAllByText(/iniciado/).filter((el) => !el.matches('.hint'))).toHaveLength(1)
  })
})

describe('onde estou: a mesma resposta na home e em /progresso', () => {
  // A próxima ação é da etapa 3 (C e compilação); o roadmap sugere a etapa 1.
  const ahead = {
    ...continueView,
    nextAction: { kind: 'restart_note' as const, text: 'Rodar gcc -c soma.c', topicId: 'compilation-pipeline' },
    suggestedTopic: { topicId: 'terminal-shell', title: 'Terminal e shell', reason: 'Próximo do roadmap.' },
  }

  it('a linha AGORA usa a posição da home e explica a próxima ação em outra etapa', async () => {
    setup()
    server.use(http.get('/api/me/continue', () => HttpResponse.json(ahead)))
    renderApp('/progresso')
    const journey = await screen.findByRole('region', { name: 'Do ponto A ao ponto B' })
    expect(await within(journey).findByText(/^Etapa 1 de 3: Ferramentas e execução\./)).toBeInTheDocument()
    expect(within(journey).getByText('Sua próxima ação já é da etapa 2: C e compilação.')).toBeInTheDocument()
    expect(within(journey).queryByText(/Etapa 3 de/)).not.toBeInTheDocument()
  })

  it('em inglês, a linha NOW e a nota da próxima ação saem em inglês', async () => {
    setup(metrics, [repo], 'en')
    server.use(http.get('/api/me/continue', () => HttpResponse.json(ahead)))
    renderApp('/progresso')
    const journey = await screen.findByRole('region', { name: 'From point A to point B' })
    expect(await within(journey).findByText(/^Stage 1 of 3: Ferramentas e execução\./)).toBeInTheDocument()
    expect(within(journey).getByText('Your next action is already in stage 2: C e compilação.')).toBeInTheDocument()
  })

  it('num ramo, em inglês, a linha NOW diz "branch" sem o prefixo "Ramo:"', async () => {
    setup(metrics, [repo], 'en')
    server.use(
      http.get('/api/me/continue', () =>
        HttpResponse.json({ ...continueView, suggestedTopic: { topicId: 'idor-local-lab', title: 'IDOR em lab local', reason: 'x' } }),
      ),
    )
    renderApp('/progresso')
    const journey = await screen.findByRole('region', { name: 'From point A to point B' })
    expect(await within(journey).findByText(/^Branch: ataque autorizado\./)).toBeInTheDocument()
  })

  it('a home diz a mesma etapa', async () => {
    setup()
    server.use(http.get('/api/me/continue', () => HttpResponse.json(ahead)))
    renderApp('/')
    const where = await screen.findByRole('region', { name: 'Onde você está' })
    expect(await within(where).findByText(/Etapa 1 de 3/)).toBeInTheDocument()
    expect(within(where).getByText('Sua próxima ação já é da etapa 2: C e compilação.')).toBeInTheDocument()
  })
})

describe('progresso na página inicial', () => {
  it('mostra a jornada, o tempo estudado e o que já construiu sem sair da home', async () => {
    setup()
    renderApp('/')
    // Na home, "Onde você está" substitui a jornada (que continua em /progresso).
    const where = await screen.findByRole('region', { name: 'Onde você está' })
    expect(await within(where).findByText(/Etapa 1 de 3/)).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Do ponto A ao ponto B' })).not.toBeInTheDocument()

    const time = await screen.findByRole('region', { name: 'Tempo estudado' })
    expect(await within(time).findByText('1h35')).toBeInTheDocument()
    expect(within(within(time).getByRole('list', { name: 'Minutos por semana' })).getAllByRole('listitem')).toHaveLength(8)

    const built = screen.getByRole('region', { name: 'O que você já construiu' })
    expect(await within(built).findByRole('link', { name: 'CLI de tarefas em C' })).toBeInTheDocument()

    expect(screen.getByRole('link', { name: 'Ver progresso detalhado' })).toHaveAttribute('href', '/progresso')
    expect(screen.getByRole('link', { name: 'Lia' })).toHaveAttribute('href', '/progresso')
  })

  it('sem blocos ainda, a home convida a usar o pomodoro', async () => {
    setup(emptyMetrics, [])
    renderApp('/')
    const time = await screen.findByRole('region', { name: 'Tempo estudado' })
    expect(await within(time).findByText('Nenhum bloco de foco ainda')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Seu padrão' })).not.toBeInTheDocument()
  })
})

describe('calendário de estudo (heatmap)', () => {
  const recent = {
    year: null, from: '2025-10-20', to: '2026-10-18', years: [2025, 2026],
    days: [{ date: '2026-10-12', minutes: 85 }, { date: '2026-10-14', minutes: 20 }],
  }

  it('pinta cada dia pelo tempo estudado e resume sem falar em sequência', async () => {
    setup()
    server.use(http.get('/api/me/focus-calendar', () => HttpResponse.json(recent)))
    renderApp('/progresso')
    const section = await screen.findByRole('region', { name: 'Calendário de estudo' })
    expect(await within(section).findByRole('list', { name: /2 dias com estudo/ })).toBeInTheDocument()
    expect(within(section).getByTitle('1h25 de foco em 12/10/2026')).toHaveAttribute('data-level', '3')
    expect(within(section).getByTitle('20 min de foco em 14/10/2026')).toHaveAttribute('data-level', '1')
    expect(within(section).getByTitle('Sem estudo em 13/10/2026')).toHaveAttribute('data-level', '0')
    expect(within(section).queryByText(/seguid|sequência|streak/i)).not.toBeInTheDocument()
  })

  it('o fuso faz parte da chave do cache: outro fuso é outro calendário de dias locais', async () => {
    setup()
    server.use(http.get('/api/me/focus-calendar', () => HttpResponse.json(recent)))
    const { queryClient } = renderApp('/progresso')
    const section = await screen.findByRole('region', { name: 'Calendário de estudo' })
    await within(section).findByRole('list', { name: /2 dias com estudo/ })
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    expect(queryClient.getQueryCache().find({ queryKey: ['mine', 'calendar', null, tz], exact: true })).toBeDefined()
  })

  it('cada dia tem nome acessível com a data e os minutos, não só o title', async () => {
    setup()
    server.use(http.get('/api/me/focus-calendar', () => HttpResponse.json(recent)))
    renderApp('/progresso')
    const section = await screen.findByRole('region', { name: 'Calendário de estudo' })
    const days = await within(section).findByRole('list', { name: /Dias do calendário/ })
    expect(within(days).getByRole('listitem', { name: '1h25 de foco em 12/10/2026' })).toHaveAttribute('data-level', '3')
    expect(within(days).getByRole('listitem', { name: 'Sem estudo em 13/10/2026' })).toHaveAttribute('data-level', '0')
    // Um item por dia do período (20/10/2025 a 18/10/2026), sem as casas de fora.
    expect(within(days).getAllByRole('listitem')).toHaveLength(364)
  })

  it('meses, dias da semana e datas seguem o idioma (Intl)', async () => {
    setup()
    server.use(http.get('/api/me/focus-calendar', () => HttpResponse.json(recent)))
    const { unmount } = renderApp('/progresso')
    let section = await screen.findByRole('region', { name: 'Calendário de estudo' })
    await within(section).findByRole('list', { name: /2 dias com estudo/ })
    expect(within(section).getAllByText('out')).toHaveLength(2)
    expect(within(section).getByText('Seg')).toBeInTheDocument()
    unmount()

    setup(metrics, [repo], 'en')
    server.use(http.get('/api/me/focus-calendar', () => HttpResponse.json(recent)))
    renderApp('/progresso')
    section = await screen.findByRole('region', { name: 'Study calendar' })
    const days = await within(section).findByRole('list', { name: 'Calendar days: 2 days with study, 1h 45m of focus' })
    expect(within(section).getAllByText('Oct')).toHaveLength(2)
    expect(within(section).getByText('Mon')).toBeInTheDocument()
    expect(within(section).getByText('Wed')).toBeInTheDocument()
    expect(within(days).getByRole('listitem', { name: '1h 25m of focus on 10/12/2026' })).toHaveAttribute('data-level', '3')
    expect(within(days).getByRole('listitem', { name: 'No study on 10/13/2026' })).toHaveAttribute('data-level', '0')
    expect(within(section).getByText('2 days').closest('p')).toHaveTextContent('2 days with study · 1h 45m of focus in this period')
  })

  it('troca para um ano específico', async () => {
    const years: (string | null)[] = []
    setup()
    server.use(
      http.get('/api/me/focus-calendar', ({ request }) => {
        const year = new URL(request.url).searchParams.get('year')
        years.push(year)
        return HttpResponse.json(
          year === '2025'
            ? { year: 2025, from: '2025-01-01', to: '2025-12-31', years: [2025, 2026], days: [{ date: '2025-03-10', minutes: 120 }] }
            : recent,
        )
      }),
    )
    const { user } = renderApp('/progresso')
    const section = await screen.findByRole('region', { name: 'Calendário de estudo' })
    await user.click(await within(section).findByRole('button', { name: '2025' }))
    expect(within(section).getByRole('button', { name: '2025' })).toHaveAttribute('aria-pressed', 'true')
    expect(await within(section).findByTitle('2h de foco em 10/03/2025')).toHaveAttribute('data-level', '4')
    expect(years).toContain('2025')
  })
})

describe('meu progresso em inglês', () => {
  it('títulos, padrão e calendário em inglês, sem streaks', async () => {
    setup(metrics, [repo], 'en')
    renderApp('/progresso')
    expect(await screen.findByRole('heading', { level: 1, name: 'My progress' })).toBeInTheDocument()
    const time = screen.getByRole('region', { name: 'Time studied' })
    expect(within(time).getByText(/22 focus blocks/)).toBeInTheDocument()
    expect(within(time).getByRole('list', { name: 'Minutes per week' })).toBeInTheDocument()
    expect(within(time).getByText(/^week of 10\/12/)).toBeInTheDocument()
    const pattern = screen.getByRole('region', { name: 'Your pattern' })
    expect(within(pattern).getByText('Tuesday')).toBeInTheDocument()
    expect(within(pattern).getByText('around 9:00')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'From point A to point B' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Progress by stage' })).toBeInTheDocument()
    const calendar = screen.getByRole('region', { name: 'Study calendar' })
    expect(within(calendar).getByRole('button', { name: 'Last 12 months' })).toBeInTheDocument()
    expect(screen.queryByText(/streak|in a row|sequência/i)).not.toBeInTheDocument()
  })
})

describe('meu progresso em inglês — títulos que caíram no pt-BR', () => {
  it('tópicos e etapas sem tradução levam lang="pt-BR" (tempo por tópico, por etapa, o que já construiu)', async () => {
    setup(metrics, [repo], 'en')
    server.use(
      http.get('/api/curriculum', () => HttpResponse.json(roadmapMissingEn)),
      http.get('/api/me/progress', () =>
        HttpResponse.json({ 'compilation-pipeline': { status: 'demonstrated', resourcesOpened: 0, attempts: 0, evidence: 1, acceptedReviews: 1 } }),
      ),
    )
    renderApp('/progresso')
    const perTopic = await screen.findByRole('region', { name: 'Time per topic' })
    expect(within(perTopic).getByRole('link', { name: 'O pipeline de compilação' }).closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
    const stages = screen.getByRole('region', { name: 'Progress by stage' })
    expect(within(stages).getByText(/C e compilação/).closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
    const built = screen.getByRole('region', { name: "What you've built" })
    for (const el of within(built).getAllByText('O pipeline de compilação')) expect(el.closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
  })
})
