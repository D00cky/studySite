import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { Roadmap } from '../../api/types'
import { emptyWorkspace, roadmap, topicPage } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

function setup() {
  server.use(...signedIn())
  server.use(
    http.get('/api/me/progress', () =>
      HttpResponse.json({ 'compilation-pipeline': { ...emptyWorkspace.progress, status: 'demonstrated', acceptedReviews: 1 } }),
    ),
  )
}

describe('roadmap — lista (?visao=lista)', () => {
  it('agrupa tópicos por etapa, na ordem, com ramos separados', async () => {
    setup()
    renderApp('/roadmap?visao=lista')
    const cs = await screen.findByRole('region', { name: 'Ciência da Computação' })
    const core = within(cs).getByRole('list', { name: 'Tronco comum' })
    const stages = within(core)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent)
    expect(stages).toEqual([
      expect.stringContaining('Ferramentas e execução'),
      expect.stringContaining('C e compilação'),
      expect.stringContaining('Sistemas operacionais'),
    ])
    const se = screen.getByRole('region', { name: 'Engenharia de Software' })
    const branches = within(se).getByRole('list', { name: 'Ramos opcionais' })
    expect(within(branches).getByRole('link', { name: 'HTML semântico e acessibilidade' })).toBeInTheDocument()
  })

  it('cada tópico é um link e mostra status do conteúdo e progresso pessoal', async () => {
    setup()
    renderApp('/roadmap?visao=lista')
    const link = await screen.findByRole('link', { name: 'O pipeline de compilação' })
    expect(link).toHaveAttribute('href', '/topicos/compilation-pipeline')
    const item = link.closest('li')!
    expect(within(item).getByText('Demonstrado')).toBeInTheDocument()
    const planned = screen.getByRole('link', { name: 'Processos e syscalls' }).closest('li')!
    expect(within(planned).getByText('Lição planejada')).toBeInTheDocument()
  })

  it('os nomes dos ramos começam com maiúscula, sem o prefixo "Ramo:"', async () => {
    setup()
    renderApp('/roadmap?visao=lista')
    const se = await screen.findByRole('region', { name: 'Engenharia de Software' })
    expect(within(se).getByRole('heading', { level: 3, name: 'Fundamentos de frontend' })).toBeInTheDocument()
  })

  it('busca sem diferenciar acentos', async () => {
    setup()
    const { user } = renderApp('/roadmap?visao=lista')
    await user.type(await screen.findByLabelText('Buscar tópico'), 'compilacao')
    expect(screen.getByRole('link', { name: 'O pipeline de compilação' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Terminal e shell' })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('1 tópico')
  })

  it('filtra por etapa e por lições completas', async () => {
    setup()
    const { user } = renderApp('/roadmap?visao=lista')
    await user.selectOptions(await screen.findByLabelText('Etapa'), 's01-tools')
    expect(screen.getByRole('link', { name: 'Terminal e shell' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'O pipeline de compilação' })).not.toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Etapa'), '')
    await user.click(screen.getByLabelText('Só lições completas'))
    expect(screen.queryByRole('link', { name: 'Processos e syscalls' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'O pipeline de compilação' })).toBeInTheDocument()
  })
})

describe('roadmap — dependências (?visao=grafo)', () => {
  it('alterna para o grafo de dependências e guarda a visão na URL', async () => {
    setup()
    const { user, router } = renderApp('/roadmap')
    await user.click(await screen.findByRole('button', { name: 'Dependências' }))
    expect(screen.getByRole('button', { name: 'Dependências' })).toHaveAttribute('aria-pressed', 'true')
    expect(router.state.location.search).toBe('?visao=grafo')
  })

  it('seleciona um nó pelo teclado e mostra dependências', async () => {
    setup()
    const { user } = renderApp('/roadmap?visao=grafo')
    const node = await screen.findByRole('button', { name: /O pipeline de compilação/ })
    node.focus()
    await user.keyboard('{Enter}')
    const details = screen.getByRole('region', { name: 'Tópico selecionado' })
    expect(within(details).getByRole('link', { name: 'Terminal e shell' })).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: 'Processos e syscalls' })).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: 'Abrir tópico' })).toHaveAttribute('href', '/topicos/compilation-pipeline')
  })
})

describe('roadmap — trilha (?visao=trilha, inspirada no roadmap.sh)', () => {
  it('mostra as etapas como nós numerados ao longo da trilha, com progresso por etapa', async () => {
    setup()
    renderApp('/roadmap?visao=trilha')
    expect(await screen.findByRole('button', { name: 'Trilha' })).toHaveAttribute('aria-pressed', 'true')
    const trail = screen.getByRole('list', { name: 'Trilha do tronco comum' })
    const stages = within(trail)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent)
    expect(stages).toEqual([
      expect.stringContaining('Ferramentas e execução'),
      expect.stringContaining('C e compilação'),
      expect.stringContaining('Sistemas operacionais'),
    ])
    const cStage = within(trail)
      .getByRole('heading', { level: 3, name: /C e compilação/ })
      .closest('li')!
    expect(cStage).toHaveTextContent('1/1 demonstrados')
    expect(screen.getByRole('list', { name: 'Ramos opcionais' })).toBeInTheDocument()
  })

  it('cada tópico mostra seu estado de progresso no nome acessível', async () => {
    setup()
    renderApp('/roadmap?visao=trilha')
    expect(await screen.findByRole('button', { name: /O pipeline de compilação.*Demonstrado/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Processos e syscalls.*lição planejada/ })).toBeInTheDocument()
  })

  it('abre um painel lateral com o resumo do tópico e fecha com Esc', async () => {
    setup()
    server.use(http.get('/api/curriculum/topics/compilation-pipeline', () => HttpResponse.json(topicPage)))
    const { user } = renderApp('/roadmap?visao=trilha')
    await user.click(await screen.findByRole('button', { name: /O pipeline de compilação/ }))
    const panel = await screen.findByRole('dialog', { name: 'O pipeline de compilação' })
    expect(within(panel).getByText('Separar e observar cada etapa.')).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Abrir lição' })).toHaveAttribute('href', '/topicos/compilation-pipeline')
    expect(within(panel).getByRole('link', { name: 'Terminal e shell' })).toBeInTheDocument()
    expect(within(panel).getByRole('heading', { name: /Kit mínimo/ })).toBeInTheDocument()
    expect(within(panel).getByText('./prog; echo $?', { selector: 'code' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('roadmap — visão padrão', () => {
  it('abre na Lista, a visão primária', async () => {
    setup()
    renderApp('/roadmap')
    expect(await screen.findByRole('button', { name: 'Lista' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Trilha' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('region', { name: 'Ciência da Computação' })).toBeInTheDocument()
  })

  it('a Trilha fica na URL como ?visao=trilha', async () => {
    setup()
    const { user, router } = renderApp('/roadmap')
    await user.click(await screen.findByRole('button', { name: 'Trilha' }))
    expect(router.state.location.search).toBe('?visao=trilha')
    expect(screen.getByRole('list', { name: 'Trilha do tronco comum' })).toBeInTheDocument()
  })
})

describe('roadmap — status e próximo passo visíveis', () => {
  it('a legenda separa os cinco estados', async () => {
    setup()
    renderApp('/roadmap')
    const legend = await screen.findByRole('list', { name: 'Legenda' })
    const items = within(legend)
      .getAllByRole('listitem')
      .map((li) => li.textContent?.trim())
    expect(items).toEqual(expect.arrayContaining(['Não iniciado', 'Explorando', 'Praticando', 'Com evidência', 'Demonstrado']))
  })

  it('a legenda usa as tags reais (texto + ícone), não quadradinhos de cor', async () => {
    setup()
    renderApp('/roadmap')
    const legend = await screen.findByRole('list', { name: 'Legenda' })
    expect(legend.querySelector('.legend-swatch')).toBeNull()
    for (const [label, tone] of [
      ['Não iniciado', 'status-not-started'],
      ['Explorando', 'status-exploring'],
      ['Demonstrado', 'status-demonstrated'],
    ]) {
      const tag = within(legend).getByText(label)
      expect(tag).toHaveClass('tag', tone)
      expect(tag.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
    expect(within(legend).getByText('Lição planejada')).toHaveClass('tag')
  })

  it('na Trilha, cada tópico mostra o status em texto, com classe kebab-case', async () => {
    setup()
    renderApp('/roadmap?visao=trilha')
    const done = await screen.findByRole('button', { name: /O pipeline de compilação/ })
    expect(within(done).getByText('Demonstrado')).toBeInTheDocument()
    expect(done).toHaveClass('status-demonstrated')
    const fresh = screen.getByRole('button', { name: /Processos e syscalls/ })
    expect(within(fresh).getByText('Não iniciado')).toBeInTheDocument()
    expect(fresh).toHaveClass('status-not-started')
    expect(document.querySelector('[class*="status-not_started"]')).toBeNull()
  })

  it('no Grafo, cada nó mostra o status em texto', async () => {
    setup()
    renderApp('/roadmap?visao=grafo')
    const done = await screen.findByRole('button', { name: /O pipeline de compilação/ })
    expect(within(done).getByText('Demonstrado')).toBeInTheDocument()
    const fresh = screen.getByRole('button', { name: /Processos e syscalls/ })
    expect(within(fresh).getByText('Não iniciado')).toBeInTheDocument()
  })

  it('marca o tópico sugerido como "Próximo" na Lista e na Trilha', async () => {
    setup()
    const { user } = renderApp('/roadmap')
    const link = await screen.findByRole('link', { name: 'Terminal e shell' })
    expect(await within(link.closest('li')!).findByText('Próximo')).toBeInTheDocument()
    expect(
      within(screen.getByRole('link', { name: 'O pipeline de compilação' }).closest('li')!).queryByText('Próximo'),
    ).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Trilha' }))
    const node = screen.getByRole('button', { name: /Terminal e shell.*Próximo/ })
    expect(within(node).getByText('Próximo')).toBeInTheDocument()
  })
})

describe('roadmap — grafo com roving tabindex', () => {
  it('tem uma única parada de Tab e as setas movem o foco entre os nós', async () => {
    setup()
    const { user } = renderApp('/roadmap?visao=grafo')
    const graph = await screen.findByRole('group', { name: 'Grafo de dependências entre tópicos' })
    const nodes = within(graph).getAllByRole('button')
    expect(nodes.filter((n) => n.getAttribute('tabindex') === '0')).toHaveLength(1)

    const first = within(graph).getByRole('button', { name: /Terminal e shell/ })
    first.focus()
    await user.keyboard('{ArrowRight}')
    const next = within(graph).getByRole('button', { name: /O pipeline de compilação/ })
    expect(next).toHaveFocus()
    expect(next).toHaveAttribute('tabindex', '0')
    expect(first).toHaveAttribute('tabindex', '-1')
    await user.keyboard(' ')
    expect(next).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('roadmap — painel do tópico é modal', () => {
  function openDrawer() {
    setup()
    server.use(http.get('/api/curriculum/topics/compilation-pipeline', () => HttpResponse.json(topicPage)))
    return renderApp('/roadmap?visao=trilha')
  }

  it('prende o foco dentro do painel, deixa o fundo inerte e devolve o foco ao fechar', async () => {
    const { user } = openDrawer()
    const trigger = await screen.findByRole('button', { name: /O pipeline de compilação/ })
    await user.click(trigger)
    const panel = await screen.findByRole('dialog', { name: 'O pipeline de compilação' })
    expect(panel).toHaveAttribute('aria-modal', 'true')
    await within(panel).findByRole('heading', { name: /Kit mínimo/ })
    expect(screen.getByRole('main', { hidden: true }).closest('[inert]')).not.toBeNull()

    const close = within(panel).getByRole('button', { name: /Fechar/ })
    expect(close).toHaveFocus()
    await user.tab({ shift: true })
    expect(within(panel).getByRole('link', { name: 'Abrir lição' })).toHaveFocus()
    await user.tab()
    expect(close).toHaveFocus()
    for (let i = 0; i < 12; i++) {
      await user.tab()
      expect(panel).toContainElement(document.activeElement as HTMLElement)
    }

    await user.click(close)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('main').closest('[inert]')).toBeNull()
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('Esc fecha e devolve o foco ao tópico que abriu', async () => {
    const { user } = openDrawer()
    const trigger = await screen.findByRole('button', { name: /O pipeline de compilação/ })
    await user.click(trigger)
    await screen.findByRole('dialog', { name: 'O pipeline de compilação' })
    expect(screen.getByRole('main', { hidden: true }).closest('[inert]')).not.toBeNull()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('main').closest('[inert]')).toBeNull()
    await waitFor(() => expect(trigger).toHaveFocus())
  })
})

describe('roadmap — lista por etapas recolhidas (direção B)', () => {
  /** O <details> da etapa cujo título contém `name`. */
  function stageOf(name: RegExp) {
    return screen.getByRole('heading', { level: 3, name }).closest('details')!
  }

  it('só a etapa atual (a do tópico "Próximo") abre por padrão e leva "Você está aqui"', async () => {
    setup()
    renderApp('/roadmap')
    await screen.findByText('Você está aqui')
    const current = stageOf(/Ferramentas e execução/)
    expect(current).toHaveAttribute('open')
    expect(within(current.querySelector('summary')!).getByText('Você está aqui')).toBeInTheDocument()
    for (const other of [/C e compilação/, /Sistemas operacionais/, /fundamentos de frontend/i]) {
      expect(stageOf(other)).not.toHaveAttribute('open')
      expect(within(stageOf(other)).queryByText('Você está aqui')).toBeNull()
    }
  })

  it('cada resumo de etapa mostra "X/Y demonstrados"; dentro de "Ramos opcionais" não há tag [Ramo] repetida', async () => {
    setup()
    renderApp('/roadmap')
    await screen.findByText('Você está aqui')
    expect(stageOf(/C e compilação/).querySelector('summary')).toHaveTextContent('1/1 demonstrados')
    expect(stageOf(/Ferramentas e execução/).querySelector('summary')).toHaveTextContent('0/1 demonstrados')
    const branches = within(screen.getByRole('region', { name: 'Engenharia de Software' })).getByRole('list', {
      name: 'Ramos opcionais',
    })
    const branch = within(branches)
      .getByRole('heading', { level: 3, name: /fundamentos de frontend/i })
      .closest('details')!
    expect(within(branch.querySelector('summary')!).queryByText('Ramo')).not.toBeInTheDocument()
  })

  it('com busca ou filtro ativo, abre todas as etapas para mostrar o resultado', async () => {
    setup()
    const { user } = renderApp('/roadmap')
    await screen.findByText('Você está aqui')
    await user.type(screen.getByLabelText('Buscar tópico'), 'compilacao')
    expect(stageOf(/C e compilação/)).toHaveAttribute('open')
  })

  it('o tópico continua link para a lição e "Detalhes" abre o painel, devolvendo o foco ao fechar', async () => {
    setup()
    server.use(http.get('/api/curriculum/topics/compilation-pipeline', () => HttpResponse.json(topicPage)))
    const { user } = renderApp('/roadmap')
    const link = await screen.findByRole('link', { name: 'O pipeline de compilação' })
    expect(link).toHaveAttribute('href', '/topicos/compilation-pipeline')
    const details = within(link.closest('li')!).getByRole('button', { name: 'Detalhes de O pipeline de compilação' })
    await user.click(details)
    expect(await screen.findByRole('dialog', { name: 'O pipeline de compilação' })).toHaveAttribute('aria-modal', 'true')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(details).toHaveFocus())
  })
})

/** Roadmap com a etapa core de segurança, para a área cyber ter tronco e ramos. */
const withSecurity: Roadmap = {
  ...roadmap,
  stages: [
    ...roadmap.stages,
    {
      id: 's14-security',
      order: 14,
      kind: 'core',
      title: 'Segurança',
      summary: 'Autenticação e autorização.',
      area: 'cyber',
      status: 'authored',
      dependsOn: ['s07-operating-systems'],
      mathThreads: [],
      crossCutting: [],
    },
  ],
  topics: [
    ...roadmap.topics,
    {
      id: 'authn-authz',
      stage: 's14-security',
      title: 'Autenticação e autorização',
      status: 'authored',
      objective: 'Separar quem é de o que pode.',
      prerequisites: [],
      related: [],
    },
  ],
}

function setupAreas(data: Roadmap = withSecurity) {
  setup()
  server.use(http.get('/api/curriculum', () => HttpResponse.json(data)))
}

/** Título (h2) de cada região de área, na ordem do documento. */
const areaTitles = () =>
  screen
    .getAllByRole('region')
    .map((r) => r.querySelector(':scope > header h2, :scope > h2')?.textContent)
    .filter(Boolean)

describe('roadmap — áreas e ramos Red/Blue', () => {
  it('a lista agrupa por Ciência da Computação, Engenharia de Software e Cybersecurity; Red Team e Blue Team são ramos separados, sem seta entre eles', async () => {
    setupAreas()
    renderApp('/roadmap')
    const cs = await screen.findByRole('region', { name: 'Ciência da Computação' })
    expect(areaTitles()).toEqual(['Ciência da Computação', 'Engenharia de Software', 'Cybersecurity'])
    expect(within(cs).getByText('Como a máquina e o software funcionam.')).toBeInTheDocument()

    // O tronco comum continua identificável: lista própria, número na etapa, "Você está aqui".
    const csCore = within(cs).getByRole('list', { name: 'Tronco comum' })
    expect(within(csCore).getByRole('heading', { level: 3, name: '1. Ferramentas e execução' })).toBeInTheDocument()
    expect(within(csCore).getByText('Você está aqui')).toBeInTheDocument()

    const cyber = screen.getByRole('region', { name: 'Cybersecurity' })
    expect(within(cyber).getByText('Defesa e ataque autorizados.')).toBeInTheDocument()
    const cyberCore = within(cyber).getByRole('list', { name: 'Tronco comum' })
    expect(within(cyberCore).getByRole('heading', { level: 3, name: '14. Segurança' })).toBeInTheDocument()

    const branches = within(cyber).getByRole('list', { name: 'Ramos opcionais' })
    const items = within(branches)
      .getAllByRole('listitem')
      .filter((li) => li.parentElement === branches)
    expect(items).toHaveLength(2)
    const [red, blue] = items as [HTMLElement, HTMLElement]
    expect(within(red).getByRole('heading', { level: 3, name: 'Ataque autorizado' })).toBeInTheDocument()
    expect(within(blue).getByRole('heading', { level: 3, name: 'Detecção e resposta' })).toBeInTheDocument()
    // Tag do time: texto visível, ícone decorativo e cor só como reforço.
    const redTag = within(red).getByText('Red Team')
    expect(redTag).toHaveClass('tag', 'team-red')
    expect(redTag.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(within(blue).getByText('Blue Team')).toHaveClass('tag', 'team-blue')
    // Cada ramo é independente: nenhum fala do outro.
    expect(within(red).queryByText(/Blue Team/)).toBeNull()
    expect(within(blue).queryByText(/Red Team/)).toBeNull()
    expect(within(red).getByRole('link', { name: 'IDOR em lab local' })).toBeInTheDocument()
    expect(within(blue).getByRole('link', { name: 'Triagem de logs de autenticação' })).toBeInTheDocument()
  })

  it('filtra por área pela URL (?area=cyber) e pelo seletor "Área"', async () => {
    setupAreas()
    const { user, router } = renderApp('/roadmap?area=cyber')
    expect(await screen.findByRole('region', { name: 'Cybersecurity' })).toBeInTheDocument()
    expect(screen.getByLabelText('Área')).toHaveValue('cyber')
    expect(screen.queryByRole('region', { name: 'Ciência da Computação' })).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('3 tópicos')
    // A etapa só oferece as da área escolhida.
    const stageOptions = within(screen.getByLabelText('Etapa'))
      .getAllByRole('option')
      .map((o) => o.textContent)
    expect(stageOptions).toEqual(['Todas', '14. Segurança', 'Ataque autorizado', 'Detecção e resposta'])

    await user.selectOptions(screen.getByLabelText('Área'), '')
    expect(router.state.location.search).toBe('')
    expect(screen.getByRole('region', { name: 'Ciência da Computação' })).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Área'), 'se')
    expect(router.state.location.search).toBe('?area=se')
    expect(screen.queryByRole('region', { name: 'Cybersecurity' })).toBeNull()
  })

  it('na Trilha, cada etapa mostra a área, e os ramos levam a tag do time', async () => {
    setupAreas()
    renderApp('/roadmap?visao=trilha')
    const trail = await screen.findByRole('list', { name: 'Trilha do tronco comum' })
    const security = within(trail)
      .getByRole('heading', { level: 3, name: /Segurança/ })
      .closest('li')!
    expect(within(security).getByText('Cybersecurity')).toBeInTheDocument()
    const branches = screen.getByRole('list', { name: 'Ramos opcionais' })
    const red = within(branches).getByRole('heading', { level: 3, name: 'Ataque autorizado' }).closest('li')!
    expect(within(red).getByText('Red Team')).toHaveClass('tag', 'team-red')
    expect(within(red).queryByText('Blue Team')).toBeNull()
  })

  it('no Grafo, o rótulo da coluna traz a área e não há aresta entre Red e Blue, mesmo com dado errado', async () => {
    // Dado inválido de propósito (o validator do backend rejeita): o grafo ainda não liga os dois times.
    const crossed: Roadmap = {
      ...withSecurity,
      topics: withSecurity.topics.map((t) =>
        t.id === 'auth-log-triage' ? { ...t, prerequisites: ['processes-syscalls', 'idor-local-lab'] } : t,
      ),
    }
    setupAreas(crossed)
    renderApp('/roadmap?visao=grafo')
    const graph = await screen.findByRole('group', { name: 'Grafo de dependências entre tópicos' })
    expect(within(graph).getByText('Cybersecurity · Red Team')).toBeInTheDocument()
    expect(within(graph).getByText('Cybersecurity · Blue Team')).toBeInTheDocument()
    expect(graph.querySelector('[data-edge="idor-local-lab->auth-log-triage"]')).toBeNull()
    expect(graph.querySelector('[data-edge="processes-syscalls->auth-log-triage"]')).not.toBeNull()
  })
})
