import { screen, waitFor, within } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Activity, ContinueView, Roadmap, Stage, StudyGap, StudySession } from '../../api/types'
import { continueView, emptyWorkspace, roadmap, topicPage } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

afterEach(() => vi.restoreAllMocks())

function withSessions(sessions: StudySession[]) {
  return http.get('/api/me/study-sessions', () => HttpResponse.json(sessions))
}

function withContinue(view: Partial<ContinueView>) {
  return http.get('/api/me/continue', () => HttpResponse.json({ ...continueView, ...view }))
}

describe('painel continue de onde parou', () => {
  it('destaca uma única próxima ação com link para o tópico', async () => {
    server.use(...signedIn(), withSessions([]))
    renderApp('/')
    const next = await screen.findByRole('region', { name: 'Próxima ação' })
    expect(within(next).getByText('Rode echo $PATH e conte os diretórios.')).toBeInTheDocument()
    expect(within(next).getByRole('link', { name: /Terminal e shell/ })).toHaveAttribute('href', '/topicos/terminal-shell')
  })

  it('renderiza código inline na próxima ação em vez de crases cruas', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withContinue({ nextAction: { kind: 'start_topic', text: 'Rode `echo $PATH` e conte.', topicId: 'terminal-shell' } }),
    )
    renderApp('/')
    expect(await screen.findByText('echo $PATH', { selector: 'code' })).toBeInTheDocument()
    expect(screen.queryByText(/`/)).not.toBeInTheDocument()
  })

  it('mostra a nota de retomada deixada na última sessão', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withContinue({
        nextAction: { kind: 'restart_note', text: 'Rodar gcc sem_main.o', topicId: 'compilation-pipeline' },
        restartPoint: {
          id: 's1', mode: 'survival', topicId: 'compilation-pipeline', startedAt: '2026-10-17T10:00:00Z',
          endedAt: '2026-10-17T10:25:00Z', restartNote: 'Falta explicar o erro de linking', nextAction: 'Rodar gcc sem_main.o',
        },
      }),
    )
    renderApp('/')
    expect(await screen.findByText('Falta explicar o erro de linking')).toBeInTheDocument()
    expect(screen.getByText('Rodar gcc sem_main.o')).toBeInTheDocument()
  })

  it('lista feedback pedindo mudanças com link para a revisão', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withContinue({
        changesRequested: [{ reviewRequestId: 'r1', evidenceTitle: 'Etapas do pipeline', topicId: 'compilation-pipeline', updatedAt: '2026-10-17T10:00:00Z' }],
        reviewsToGive: 2,
      }),
    )
    renderApp('/')
    expect(await screen.findByRole('link', { name: 'Etapas do pipeline' })).toHaveAttribute('href', '/revisoes/r1')
    expect(screen.getByRole('link', { name: '2 revisões esperando por você' })).toHaveAttribute('href', '/time')
  })

  it('inicia uma sessão de estudo no modo escolhido', async () => {
    let body: unknown
    server.use(
      ...signedIn(),
      withSessions([]),
      http.post('/api/me/study-sessions', async ({ request }) => {
        body = await request.json()
        server.use(withSessions([{ id: 's9', mode: 'rescue', topicId: 'terminal-shell', startedAt: '2026-10-18T10:00:00Z' }]))
        return HttpResponse.json({ id: 's9' }, { status: 201 })
      }),
    )
    const { user } = renderApp('/')
    await user.selectOptions(await screen.findByLabelText('Modo da sessão'), 'rescue')
    expect(screen.getByText(/não conclui marcos/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Começar sessão' }))
    expect(body).toEqual({ mode: 'rescue', topicId: 'terminal-shell' })
    expect(await screen.findByRole('heading', { name: 'Sessão em andamento' })).toBeInTheDocument()
  })

  it('encerra a sessão com resumo, nota de retomada e próxima ação', async () => {
    let body: unknown
    server.use(
      ...signedIn(),
      withSessions([{ id: 's9', mode: 'survival', topicId: 'terminal-shell', startedAt: '2026-10-18T10:00:00Z' }]),
      http.patch('/api/me/study-sessions/s9', async ({ request }) => {
        body = await request.json()
        server.use(withSessions([]))
        return HttpResponse.json({ id: 's9' })
      }),
    )
    const { user } = renderApp('/')
    await user.type(await screen.findByLabelText('O que fiz'), 'Testei expansões')
    await user.type(screen.getByLabelText('Nota de retomada'), 'Entender aspas simples')
    await user.type(screen.getByLabelText('Próxima ação ao voltar'), 'Refazer com aspas duplas')
    await user.click(screen.getByRole('button', { name: 'Encerrar sessão' }))
    expect(body).toEqual({
      summary: 'Testei expansões',
      restartNote: 'Entender aspas simples',
      nextAction: 'Refazer com aspas duplas',
      end: true,
    })
    expect(await screen.findByRole('button', { name: 'Começar sessão' })).toBeInTheDocument()
  })
})

describe('home enxuta', () => {
  it('deixa calendário, padrão e progresso por etapa para a página de progresso', async () => {
    server.use(...signedIn())
    server.use(withSessions([]))
    renderApp('/')
    await screen.findByRole('region', { name: 'Tempo estudado' })
    expect(screen.queryByRole('region', { name: 'Calendário de estudo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Progresso por etapa' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Seu padrão' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver progresso detalhado' })).toHaveAttribute('href', '/progresso')
  })

  it('mostra as pendências antes das métricas', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withContinue({
        changesRequested: [{ reviewRequestId: 'r1', evidenceTitle: 'Etapas do pipeline', topicId: 'compilation-pipeline', updatedAt: '2026-10-17T10:00:00Z' }],
        reviewsToGive: 1,
      }),
    )
    renderApp('/')
    const pending = await screen.findByRole('region', { name: 'Pendências' })
    expect(within(pending).getByRole('link', { name: 'Etapas do pipeline' })).toHaveAttribute('href', '/revisoes/r1')
    expect(within(pending).getByRole('link', { name: '1 revisão esperando por você' })).toHaveAttribute('href', '/time')
    const time = await screen.findByRole('region', { name: 'Tempo estudado' })
    expect(pending.compareDocumentPosition(time) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // "Onde você está" vem logo depois da ação; as pendências, em seguida (coluna lateral na tela larga).
    const where = screen.getByRole('region', { name: 'Onde você está' })
    expect(where.compareDocumentPosition(pending) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('sem pendências, diz que está tudo em dia', async () => {
    server.use(...signedIn())
    server.use(withSessions([]))
    renderApp('/')
    const pending = await screen.findByRole('region', { name: 'Pendências' })
    expect(within(pending).getByText(/Nada pendente/)).toBeInTheDocument()
  })
})

describe('próxima ação roteada pelo tipo', () => {
  async function nextActionLink(view: Partial<ContinueView>) {
    server.use(...signedIn())
    server.use(withSessions([]), withContinue(view))
    renderApp('/')
    const next = await screen.findByRole('region', { name: 'Próxima ação' })
    return within(next).getByRole('link')
  }

  it('feedback esperando resposta leva ao pedido de revisão', async () => {
    const link = await nextActionLink({
      nextAction: { kind: 'respond_feedback', text: 'Responder ao feedback sobre "Etapas"', topicId: 'terminal-shell', refId: 'r1' },
    })
    expect(link).toHaveAttribute('href', '/revisoes/r1')
    expect(link).toHaveAccessibleName('Responder ao feedback')
    expect(link).toHaveClass('button')
  })

  it('tentativa em andamento leva à área de trabalho do tópico', async () => {
    const link = await nextActionLink({
      nextAction: { kind: 'continue_attempt', text: 'Continuar o exercício de Terminal e shell', topicId: 'terminal-shell', refId: 'a1' },
    })
    expect(link).toHaveAttribute('href', '/topicos/terminal-shell#trabalho')
    expect(link).toHaveAccessibleName('Continuar o exercício')
  })

  it('próximo tópico sugerido abre o tópico com um verbo', async () => {
    server.use(...signedIn())
    server.use(withSessions([]))
    renderApp('/')
    const next = await screen.findByRole('region', { name: 'Próxima ação' })
    const link = await within(next).findByRole('link', { name: 'Começar: Terminal e shell' })
    expect(link).toHaveAttribute('href', '/topicos/terminal-shell')
    expect(link).toHaveClass('button')
  })

  it('feedback sem refId leva aos pedidos de revisão no time', async () => {
    const link = await nextActionLink({ nextAction: { kind: 'respond_feedback', text: 'Responder ao feedback', topicId: 'terminal-shell' } })
    expect(link).toHaveAttribute('href', '/time')
    expect(link).toHaveAccessibleName('Ver pedidos de revisão')
  })

  it('nota de retomada com tópico vira "Retomar: X"', async () => {
    const link = await nextActionLink({ nextAction: { kind: 'restart_note', text: 'Rodar gcc sem_main.o', topicId: 'terminal-shell' } })
    // A nota fala do trabalho em andamento: abre direto na área de trabalho do tópico.
    expect(link).toHaveAttribute('href', '/topicos/terminal-shell#trabalho')
    expect(link).toHaveAccessibleName('Retomar: Terminal e shell')
  })

  it('nota de retomada sem tópico não tem botão: a nota já é a ação', async () => {
    server.use(...signedIn())
    server.use(withSessions([]), withContinue({ nextAction: { kind: 'restart_note', text: 'Reler as anotações de ontem' } }))
    renderApp('/')
    const next = await screen.findByRole('region', { name: 'Próxima ação' })
    expect(within(next).getByText('Reler as anotações de ontem')).toBeInTheDocument()
    expect(within(next).queryByRole('link')).not.toBeInTheDocument()
  })

  it('tópico sugerido já iniciado vira "Continuar: X"', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      http.get('/api/me/progress', () =>
        HttpResponse.json({ 'terminal-shell': { ...emptyWorkspace.progress, topicId: 'terminal-shell', status: 'exploring' } }),
      ),
    )
    renderApp('/')
    const next = await screen.findByRole('region', { name: 'Próxima ação' })
    expect(await within(next).findByRole('link', { name: 'Continuar: Terminal e shell' })).toHaveAttribute('href', '/topicos/terminal-shell')
  })

  it('sem tópico, leva ao roadmap', async () => {
    const link = await nextActionLink({ nextAction: { kind: 'explore', text: 'Escolha um tópico no roadmap.' } })
    expect(link).toHaveAttribute('href', '/roadmap')
    expect(link).toHaveAccessibleName('Escolher no roadmap')
  })
})

describe('continuar o exercício a partir da home', () => {
  it('abre o tópico já na área de trabalho, mesmo com o tópico carregando depois', async () => {
    const scrolled: Element[] = []
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
      scrolled.push(this)
    })
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withContinue({ nextAction: { kind: 'continue_attempt', text: 'Continuar o exercício', topicId: 'compilation-pipeline', refId: 'a1' } }),
      http.get('/api/curriculum/topics/compilation-pipeline', async () => {
        await delay(80)
        return HttpResponse.json(topicPage)
      }),
      http.get('/api/me/topics/compilation-pipeline', async () => {
        await delay(80)
        return HttpResponse.json(emptyWorkspace)
      }),
    )
    const { user, router } = renderApp('/')
    const next = await screen.findByRole('region', { name: 'Próxima ação' })
    await user.click(within(next).getByRole('link', { name: 'Continuar o exercício' }))
    await waitFor(() => expect(router.state.location.hash).toBe('#trabalho'))
    const heading = await screen.findByRole('heading', { name: 'Seu trabalho neste tópico' })
    await waitFor(() => expect(heading).toHaveFocus())
    expect(scrolled).toContain(document.getElementById('trabalho'))
  })
})

// Tronco comum com 16 etapas: as 3 do fixture nas ordens 1, 3 e 7 e as demais geradas.
const roadmap16: Roadmap = {
  areas: roadmap.areas,
  stages: [
    ...Array.from({ length: 16 }, (_, i): Stage => {
      const known = roadmap.stages.find((s) => s.kind === 'core' && s.order === i + 1)
      return known ?? { ...roadmap.stages[0]!, id: `s${String(i + 1).padStart(2, '0')}-x`, order: i + 1, title: `Etapa gerada ${i + 1}` }
    }),
    roadmap.stages.find((s) => s.kind === 'branch')!,
  ],
  topics: roadmap.topics,
}

function withActivity(activity: Partial<Activity>) {
  return http.get('/api/me/activity', () =>
    HttpResponse.json({ days: 7, tz: 'UTC', from: '2026-10-12T00:00:00Z', events: [], topics: [], ...activity }),
  )
}

const withGaps = (gaps: StudyGap[]) => http.get('/api/me/study-gaps', () => HttpResponse.json(gaps))
const at = '2026-10-17T10:00:00Z'
const itemTexts = (list: HTMLElement) =>
  within(list)
    .getAllByRole('listitem')
    .map((li) => li.textContent?.replace(/\s+/g, ' ').trim())

describe('onde você está', () => {
  it('mostra a etapa do tópico sugerido entre as 16 do tronco, a faixa das etapas e o link para o progresso', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      http.get('/api/curriculum', () => HttpResponse.json(roadmap16)),
      // A próxima ação é um feedback antigo; a posição segue o tópico sugerido.
      withContinue({
        nextAction: { kind: 'respond_feedback', text: 'Responder ao feedback', topicId: 'terminal-shell', refId: 'r1' },
        suggestedTopic: { topicId: 'processes-syscalls', title: 'Processos e syscalls', reason: 'Próximo do roadmap.' },
      }),
    )
    renderApp('/')
    const where = await screen.findByRole('region', { name: 'Onde você está' })
    expect(await within(where).findByText(/Etapa 7 de 16/)).toBeInTheDocument()
    expect(within(where).getByText('Sistemas operacionais', { selector: 'strong' })).toBeInTheDocument()
    // A área da etapa atual aparece em texto discreto; o placar continua sendo o do tronco.
    expect(within(where).getByText('Área: Ciência da Computação')).toBeInTheDocument()
    const strip = within(where).getByRole('list', { name: 'Etapas do tronco comum' })
    expect(within(strip).getAllByRole('listitem')).toHaveLength(16)
    const current = within(strip).getAllByRole('listitem').find((li) => li.getAttribute('aria-current') === 'step')
    expect(current).toHaveTextContent('Etapa 7, Sistemas operacionais: você está aqui, 0 de 1 demonstrados')
    expect(within(where).getByRole('link', { name: 'Ver progresso detalhado' })).toHaveAttribute('href', '/progresso')
    // A etapa 1 ainda está aberta: a 7 é a do tópico sugerido, e a próxima ação volta à 1.
    expect(within(where).getByText('Etapa do próximo tópico sugerido pelo roadmap.')).toBeInTheDocument()
    expect(within(where).getByText('Sua próxima ação volta à etapa 1: Ferramentas e execução.')).toBeInTheDocument()
  })

  it('explica a etapa em aberto mais antiga e avisa quando a próxima ação está adiantada', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      http.get('/api/curriculum', () => HttpResponse.json(roadmap16)),
      withContinue({
        nextAction: { kind: 'restart_note', text: 'Rodar gcc -c soma.c', topicId: 'compilation-pipeline' },
        suggestedTopic: { topicId: 'terminal-shell', title: 'Terminal e shell', reason: 'Próximo do roadmap.' },
      }),
    )
    renderApp('/')
    const next = await screen.findByRole('region', { name: 'Próxima ação' })
    expect(await within(next).findByText('Etapa 3 · C e compilação')).toBeInTheDocument()
    const where = screen.getByRole('region', { name: 'Onde você está' })
    expect(await within(where).findByText(/Etapa 1 de 16/)).toBeInTheDocument()
    expect(within(where).getByText('Sua etapa em aberto mais antiga no tronco comum.')).toBeInTheDocument()
    expect(within(where).getByText('Sua próxima ação já é da etapa 3: C e compilação.')).toBeInTheDocument()
  })

  it('com a próxima ação na mesma etapa, não fala em adiantado', async () => {
    server.use(...signedIn())
    server.use(withSessions([]), http.get('/api/curriculum', () => HttpResponse.json(roadmap16)))
    renderApp('/')
    const where = await screen.findByRole('region', { name: 'Onde você está' })
    expect(await within(where).findByText(/Etapa 1 de 16/)).toBeInTheDocument()
    expect(within(where).getByText('Sua etapa em aberto mais antiga no tronco comum.')).toBeInTheDocument()
    expect(within(where).queryByText(/adiantad/)).not.toBeInTheDocument()
  })

  it('reconhece tópico de ramo, sem número de etapa do tronco', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withContinue({
        suggestedTopic: { topicId: 'semantic-html-accessibility', title: 'HTML semântico e acessibilidade', reason: 'Ramo escolhido.' },
      }),
    )
    renderApp('/')
    const where = await screen.findByRole('region', { name: 'Onde você está' })
    expect(await within(where).findByText(/^Ramo/)).toBeInTheDocument()
    expect(within(where).getByText('fundamentos de frontend', { selector: 'strong' })).toBeInTheDocument()
    expect(within(where).queryByText(/Etapa \d+ de/)).not.toBeInTheDocument()
    expect(within(where).getByText('Área: Engenharia de Software')).toBeInTheDocument()
  })

  it('num ramo Red Team, mostra a área e o time em texto', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withContinue({ suggestedTopic: { topicId: 'idor-local-lab', title: 'IDOR em lab local', reason: 'Ramo escolhido.' } }),
    )
    renderApp('/')
    const where = await screen.findByRole('region', { name: 'Onde você está' })
    expect(await within(where).findByText('ataque autorizado', { selector: 'strong' })).toBeInTheDocument()
    expect(within(where).getByText('Área: Cybersecurity · Red Team')).toBeInTheDocument()
    expect(within(where).getByText('tópicos demonstrados no tronco comum')).toBeInTheDocument()
  })
})

describe('o que avançou nos últimos sete dias', () => {
  it('pede a janela de 7 dias no fuso do navegador', async () => {
    let url: URL | undefined
    server.use(...signedIn())
    server.use(
      withSessions([]),
      http.get('/api/me/activity', ({ request }) => {
        url = new URL(request.url)
        return HttpResponse.json({ days: 7, tz: 'UTC', from: at, events: [], topics: [] })
      }),
    )
    const { queryClient } = renderApp('/')
    await screen.findByRole('region', { name: 'O que avançou' })
    await waitFor(() => expect(url).toBeDefined())
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    expect(url!.searchParams.get('days')).toBe('7')
    expect(url!.searchParams.get('tz')).toBe(tz)
    // O fuso faz parte da chave: outro fuso é outra janela de dias, não o mesmo cache.
    expect(queryClient.getQueryCache().find({ queryKey: ['mine', 'activity', 7, tz], exact: true })).toBeDefined()
  })

  it('mostra as mudanças de status com rótulos e os registros agrupados', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withActivity({
        events: [
          { type: 'review_accepted', at, topicId: 'terminal-shell', refId: 'r1' },
          { type: 'evidence_created', at, topicId: 'compilation-pipeline', refId: 'e1' },
          { type: 'attempt_started', at, topicId: 'compilation-pipeline', refId: 'a1' },
          { type: 'resource_opened', at, topicId: 'compilation-pipeline', refId: 'gcc-overall-options' },
          { type: 'resource_opened', at, topicId: 'terminal-shell', refId: 'bash-manual' },
          { type: 'focus_completed', at, topicId: 'compilation-pipeline', refId: 'b1' },
        ],
        topics: [
          { topicId: 'terminal-shell', statusAtStart: 'evidence', statusNow: 'demonstrated' },
          { topicId: 'compilation-pipeline', statusAtStart: 'not_started', statusNow: 'evidence' },
        ],
      }),
    )
    renderApp('/')
    const adv = await screen.findByRole('region', { name: 'O que avançou' })
    const changes = await within(adv).findByRole('list', { name: 'Mudanças de status' })
    expect(itemTexts(changes)).toEqual([
      expect.stringMatching(/Terminal e shell.*Com evidência.*para.*Demonstrado/),
      expect.stringMatching(/O pipeline de compilação.*Não iniciado.*para.*Com evidência/),
    ])
    const records = within(adv).getByRole('list', { name: 'Registros' })
    expect(itemTexts(records)).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^1 revisão aprovada/),
        expect.stringMatching(/^1 evidência registrada/),
        expect.stringMatching(/^1 tentativa de exercício começada/),
        expect.stringMatching(/^2 recursos abertos/),
        expect.stringMatching(/^1 bloco de foco concluído/),
      ]),
    )
  })

  it('abrir recurso conta como explorar e nunca aparece como domínio', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withActivity({
        events: [1, 2, 3].map((n) => ({ type: 'resource_opened' as const, at, topicId: 'terminal-shell', refId: `r${n}` })),
        topics: [{ topicId: 'terminal-shell', statusAtStart: 'not_started', statusNow: 'exploring' }],
      }),
    )
    renderApp('/')
    const adv = await screen.findByRole('region', { name: 'O que avançou' })
    const records = await within(adv).findByRole('list', { name: 'Registros' })
    expect(itemTexts(records)).toEqual([expect.stringMatching(/^3 recursos abertos.*conta como explorar, não como domínio/)])
    expect(within(adv).getByText('Explorando')).toBeInTheDocument()
    expect(within(adv).queryByText('Demonstrado')).not.toBeInTheDocument()
  })

  it('sem atividade, um estado vazio honesto e sem números', async () => {
    server.use(...signedIn())
    server.use(withSessions([]))
    renderApp('/')
    const adv = await screen.findByRole('region', { name: 'O que avançou' })
    expect(await within(adv).findByText(/Nada registrado nos últimos sete dias/)).toBeInTheDocument()
    expect(adv.textContent).not.toMatch(/\d/)
    expect(within(adv).getByRole('link', { name: /Começar: Terminal e shell/ })).toHaveAttribute('href', '/topicos/terminal-shell')
  })
})

describe('o que falta', () => {
  it('cada lacuna do ciclo leva à ação certa', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withGaps([
        { kind: 'attempt_without_evidence', topicId: 'compilation-pipeline', refId: 'a1' },
        { kind: 'evidence_without_review', topicId: 'terminal-shell', refId: 'e1' },
        { kind: 'no_self_assessment', topicId: 'compilation-pipeline' },
      ]),
    )
    renderApp('/')
    const gap = await screen.findByRole('region', { name: 'O que falta' })
    expect(await within(gap).findByRole('link', { name: 'Registrar evidência: O pipeline de compilação' })).toHaveAttribute(
      'href',
      '/topicos/compilation-pipeline#trabalho',
    )
    // O pedido de revisão sai do painel de evidência, na área de trabalho.
    expect(within(gap).getByRole('link', { name: 'Pedir revisão: Terminal e shell' })).toHaveAttribute('href', '/topicos/terminal-shell#trabalho')
    expect(within(gap).getByRole('link', { name: 'Fazer autoavaliação: O pipeline de compilação' })).toHaveAttribute(
      'href',
      '/topicos/compilation-pipeline',
    )
  })

  it('mostra o que resta na etapa atual e lembra que pré-requisitos não bloqueiam', async () => {
    server.use(...signedIn())
    server.use(withSessions([]))
    renderApp('/')
    const gap = await screen.findByRole('region', { name: 'O que falta' })
    const rest = await within(gap).findByRole('list', { name: /Ainda na etapa/ })
    expect(within(rest).getByRole('link', { name: 'Terminal e shell' })).toHaveAttribute('href', '/topicos/terminal-shell')
    expect(within(rest).getByText('Não iniciado')).toBeInTheDocument()
    expect(within(gap).getByText(/Pré-requisitos guiam, não bloqueiam/)).toBeInTheDocument()
  })

  it('sem nenhum tópico aberto, não fala em "nenhuma lacuna"', async () => {
    server.use(...signedIn())
    server.use(withSessions([]), http.get('/api/me/progress', () => HttpResponse.json({})))
    renderApp('/')
    const gap = await screen.findByRole('region', { name: 'O que falta' })
    expect(await within(gap).findByText('Você ainda não abriu nenhum tópico.')).toBeInTheDocument()
    expect(within(gap).queryByText(/Nenhuma lacuna/)).not.toBeInTheDocument()
  })

  it('com tópicos abertos e sem lacunas, diz que o ciclo está em dia', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      http.get('/api/me/progress', () =>
        HttpResponse.json({ 'terminal-shell': { ...emptyWorkspace.progress, topicId: 'terminal-shell', status: 'exploring' } }),
      ),
    )
    renderApp('/')
    const gap = await screen.findByRole('region', { name: 'O que falta' })
    expect(await within(gap).findByText(/Nenhuma lacuna/)).toBeInTheDocument()
    expect(within(gap).queryByText('Você ainda não abriu nenhum tópico.')).not.toBeInTheDocument()
  })

  it('agrupa as autoavaliações que faltam sob um subtítulo, explicando uma vez só', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withGaps([
        { kind: 'attempt_without_evidence', topicId: 'compilation-pipeline', refId: 'a1' },
        { kind: 'no_self_assessment', topicId: 'compilation-pipeline' },
        { kind: 'no_self_assessment', topicId: 'terminal-shell' },
      ]),
    )
    renderApp('/')
    const gap = await screen.findByRole('region', { name: 'O que falta' })
    const group = await within(gap).findByRole('list', { name: 'Falta autoavaliação' })
    expect(within(group).getAllByRole('link').map((a) => a.textContent)).toEqual([
      'Fazer autoavaliação: O pipeline de compilação',
      'Fazer autoavaliação: Terminal e shell',
    ])
    expect(within(gap).getAllByText(/ainda não registrou como se avalia/)).toHaveLength(1)
    expect(within(group).queryByRole('link', { name: /Registrar evidência/ })).not.toBeInTheDocument()
  })
})

describe('hierarquia da home', () => {
  const position = (a: Element, b: Element) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING

  it('a próxima ação vem com marca-texto e é o único botão primário', async () => {
    server.use(...signedIn())
    server.use(withSessions([]))
    renderApp('/')
    const next = await screen.findByRole('region', { name: 'Próxima ação' })
    const link = await within(next).findByRole('link', { name: 'Começar: Terminal e shell' })
    await screen.findByRole('form', { name: 'Sessão de estudo' })
    expect(within(next).getByText('Rode echo $PATH e conte os diretórios.').closest('mark')).not.toBeNull()
    const primary = [...screen.getByRole('main').querySelectorAll('button, .button')].filter(
      (el) => !el.matches('.button-secondary, .button-quiet'),
    )
    expect(primary).toEqual([link])
  })

  it('ordem: próxima ação, onde você está, pendências, sessão, o que avançou, o que falta e o resto', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withContinue({
        recentFeedback: [{ id: 'f1', authorId: 'u-g', authorName: 'Gabriel', authorRole: 'mentor', verdict: 'comment', body: 'Boa explicação', createdAt: at }],
      }),
    )
    renderApp('/')
    const order = [
      await screen.findByRole('region', { name: 'Próxima ação' }),
      screen.getByRole('region', { name: 'Onde você está' }),
      screen.getByRole('region', { name: 'Pendências' }),
      await screen.findByRole('form', { name: 'Sessão de estudo' }),
      screen.getByRole('region', { name: 'O que avançou' }),
      screen.getByRole('region', { name: 'O que falta' }),
      screen.getByRole('region', { name: 'Feedback recente' }),
      screen.getByRole('region', { name: 'Tempo estudado' }),
    ]
    order.slice(1).forEach((el, i) => expect(position(order[i]!, el), `${i} antes de ${i + 1}`).toBeTruthy())
    // Em tela larga, pendências e sessão formam a coluna lateral ao lado da ação e da posição.
    const side = order[2]!.closest('.home-side')
    expect(side).not.toBeNull()
    expect(order[3]!.closest('.home-side')).toBe(side)
    expect(order[0]!.closest('.home-side')).toBeNull()
  })

  it('feedback recente fica fora das pendências e não conta como pendência', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withContinue({
        recentFeedback: [{ id: 'f1', authorId: 'u-g', authorName: 'Gabriel', authorRole: 'mentor', verdict: 'comment', body: 'Boa explicação', createdAt: at }],
      }),
    )
    renderApp('/')
    const pending = await screen.findByRole('region', { name: 'Pendências' })
    expect(within(pending).getByText(/Nada pendente/)).toBeInTheDocument()
    expect(within(pending).queryByText('Boa explicação')).not.toBeInTheDocument()
    const feedback = screen.getByRole('region', { name: 'Feedback recente' })
    expect(within(feedback).getByText('Boa explicação')).toBeInTheDocument()
    // Tag de veredito com ícone (ReviewTag), sempre com texto.
    expect(within(feedback).getByText('Comentário').querySelector('svg')).not.toBeNull()
  })

  it('a sessão de estudo tem âncora #sessao para o dock do foco', async () => {
    server.use(...signedIn())
    server.use(withSessions([]))
    renderApp('/')
    const session = await screen.findByRole('form', { name: 'Sessão de estudo' })
    expect(session.closest('#sessao')).not.toBeNull()
  })
})

describe('notas da home junto do contexto', () => {
  it('o modo da sessão tem rótulo curto no select e a descrição completa abaixo, sem repetir o ritmo', async () => {
    server.use(...signedIn())
    server.use(withSessions([]))
    renderApp('/')
    const session = await screen.findByRole('form', { name: 'Sessão de estudo' })
    const select = within(session).getByRole('combobox', { name: 'Modo da sessão' })
    expect(within(select).getByRole('option', { name: 'Compacto · ~90 min/semana' })).toBeInTheDocument()
    expect(within(select).getByRole('option', { name: 'Resgate excepcional · 10 min' })).toBeInTheDocument()
    expect(within(session).getByText(/Cerca de 90 minutos por semana\. Um ciclo curto\./)).toBeInTheDocument()
    expect(within(session).queryByText(/Ritmo semanal/)).not.toBeInTheDocument()
  })

  it('a última habilidade demonstrada fica dentro de "O que você já construiu"', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withContinue({ lastDemonstrated: { topicId: 'terminal-shell', acceptedAt: '2026-10-16T12:00:00Z' } }),
      http.get('/api/me/progress', () =>
        HttpResponse.json({
          'terminal-shell': {
            topicId: 'terminal-shell', status: 'demonstrated', resourcesOpened: 1, resourcesFinished: 1, attempts: 1,
            submittedAttempts: 1, evidence: 1, sharedEvidence: 1, acceptedReviews: 1,
          },
        }),
      ),
    )
    renderApp('/')
    const built = await screen.findByRole('region', { name: 'O que você já construiu' })
    expect(await within(built).findByText(/Última habilidade demonstrada: Terminal e shell/)).toBeInTheDocument()
  })
})

describe('markdown na nota de retomada e no feedback', () => {
  it('a nota de retomada fica dentro da próxima ação, com código e negrito renderizados', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withContinue({
        restartPoint: {
          id: 's1', mode: 'compact', topicId: 'compilation-pipeline', startedAt: at,
          restartNote: 'Parei antes do `nm soma.o`; falta entender o **por que** do `U`.',
        },
      }),
    )
    renderApp('/')
    const next = await screen.findByRole('region', { name: 'Próxima ação' })
    expect(within(next).getByText('nm soma.o', { selector: 'code' })).toBeInTheDocument()
    expect(within(next).getByText('por que', { selector: 'strong' })).toBeInTheDocument()
    expect(within(next).queryByText(/`|\*\*/)).not.toBeInTheDocument()
  })

  it('o feedback recente renderiza markdown em vez de asteriscos e crases', async () => {
    server.use(...signedIn())
    server.use(
      withSessions([]),
      withContinue({
        recentFeedback: [
          {
            id: 'f1', authorId: 'u-g', authorName: 'Gabriel', authorRole: 'mentor', verdict: 'changes_requested', createdAt: at,
            body: 'Falta explicar **por que** é indefinido: mostre o `-O2`.',
          },
        ],
      }),
    )
    renderApp('/')
    const feedback = await screen.findByRole('region', { name: 'Feedback recente' })
    expect(within(feedback).getByText('por que', { selector: 'strong' })).toBeInTheDocument()
    expect(within(feedback).getByText('-O2', { selector: 'code' })).toBeInTheDocument()
    expect(within(feedback).queryByText(/`|\*\*/)).not.toBeInTheDocument()
  })
})
