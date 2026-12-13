import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Roadmap } from '../../api/types'
import { emptyWorkspace, roadmap, topicPage } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { screenWidth } from '../../test/media'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

// Estes testes descrevem a tela larga (≥ 56rem), onde a Trilha abre todas as etapas;
// o recolhimento em tela estreita está em trail-a11y.test.tsx.
afterEach(() => {
  vi.unstubAllGlobals()
})

function setup() {
  screenWidth(true)
  server.use(...signedIn())
  server.use(
    http.get('/api/me/progress', () =>
      HttpResponse.json({ 'compilation-pipeline': { ...emptyWorkspace.progress, status: 'demonstrated', acceptedReviews: 1 } }),
    ),
  )
}

describe('roadmap — Trilha, a visão padrão', () => {
  it('abre na Trilha (aria-pressed) e não existe mais a visão Lista', async () => {
    setup()
    renderApp('/roadmap')
    expect(await screen.findByRole('button', { name: 'Trilha' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Dependências' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('button', { name: 'Lista' })).toBeNull()
    expect(screen.queryByLabelText('Etapa')).toBeNull()
    expect(screen.queryByLabelText('Só lições completas')).toBeNull()
    expect(screen.getByRole('region', { name: 'Tronco comum' })).toBeInTheDocument()
  })

  it.each(['?visao=lista', '?visao=trilha'])('a URL antiga %s abre a Trilha', async (search) => {
    setup()
    renderApp(`/roadmap${search}`)
    expect(await screen.findByRole('button', { name: 'Trilha' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('list', { name: 'Trilha do tronco comum' })).toBeInTheDocument()
  })

  it('separa o Tronco comum (etapas numeradas, com progresso) dos Ramos opcionais (cartões)', async () => {
    setup()
    renderApp('/roadmap')
    const core = await screen.findByRole('region', { name: 'Tronco comum' })
    const trail = within(core).getByRole('list', { name: 'Trilha do tronco comum' })
    const stages = within(trail)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent)
    expect(stages).toEqual(['Etapa 1: Ferramentas e execução', 'Etapa 3: C e compilação', 'Etapa 7: Sistemas operacionais'])
    const cStage = within(trail).getByRole('heading', { level: 3, name: /C e compilação/ }).closest('li')!
    expect(cStage).toHaveTextContent('1/1 demonstrados')
    expect(within(cStage).getByText('Do fonte ao executável.')).toHaveClass('trail-stage-summary')

    const branches = screen.getByRole('region', { name: 'Ramos opcionais' })
    expect(within(branches).getByText('Cada ramo sai de uma etapa do tronco. Faça só os que fizerem sentido para você.')).toBeInTheDocument()
    expect(within(branches).getByRole('list', { name: 'Ramos opcionais' })).toBeInTheDocument()
    // Os ramos não estão na espinha do tronco.
    expect(within(trail).queryByRole('heading', { level: 3, name: 'Fundamentos de frontend' })).toBeNull()
  })

  it('os nomes dos ramos começam com maiúscula, sem o prefixo "Ramo:"', async () => {
    setup()
    renderApp('/roadmap')
    const branches = await screen.findByRole('region', { name: 'Ramos opcionais' })
    expect(within(branches).getByRole('heading', { level: 3, name: 'Fundamentos de frontend' })).toBeInTheDocument()
  })

  it('cada ramo diz de qual etapa sai, com link para ela; a etapa leva o link de volta ao ramo', async () => {
    setup()
    renderApp('/roadmap')
    const card = (await screen.findByRole('heading', { level: 3, name: 'Fundamentos de frontend' })).closest('li')!
    expect(card).toHaveAttribute('id', 'ramo-b-frontend')
    expect(within(card).getByText(/Sai da etapa 1:/)).toHaveTextContent('Sai da etapa 1: Ferramentas e execução')
    expect(within(card).getByRole('link', { name: 'Ferramentas e execução' })).toHaveAttribute('href', '#etapa-s01-tools')

    const stage = screen.getByRole('heading', { level: 3, name: /Ferramentas e execução/ }).closest('li')!
    expect(stage).toHaveAttribute('id', 'etapa-s01-tools')
    const forks = within(stage).getByRole('list', { name: 'Ramos que saem desta etapa' })
    expect(within(forks).getByRole('link', { name: 'Ramo opcional: Fundamentos de frontend' })).toHaveAttribute(
      'href',
      '#ramo-b-frontend',
    )
    // Etapa de onde não sai ramo não tem a lista.
    const cStage = screen.getByRole('heading', { level: 3, name: /C e compilação/ }).closest('li')!
    expect(within(cStage).queryByRole('list', { name: 'Ramos que saem desta etapa' })).toBeNull()
  })

  it('cada etapa tem uma lista só de tópicos, nomeada', async () => {
    setup()
    renderApp('/roadmap')
    const list = await screen.findByRole('list', { name: 'Tópicos de C e compilação' })
    expect(within(list).getByRole('button', { name: /O pipeline de compilação/ })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Tópicos de Fundamentos de frontend' })).toBeInTheDocument()
  })

  it('busca sem diferenciar acentos, e só então mostra a contagem', async () => {
    setup()
    const { user } = renderApp('/roadmap')
    const search = await screen.findByLabelText('Buscar tópico')
    expect(search).toHaveAttribute('placeholder', 'Ex.: ponteiros')
    expect(screen.getByRole('status')).toHaveTextContent(/^$/)
    await user.type(search, 'compilacao')
    expect(screen.getByRole('button', { name: /O pipeline de compilação/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Terminal e shell/ })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('1 tópico encontrado')
  })
})

describe('roadmap — dependências (?visao=grafo)', () => {
  it('alterna para o grafo de dependências e guarda a visão na URL', async () => {
    setup()
    const { user, router } = renderApp('/roadmap')
    await user.click(await screen.findByRole('button', { name: 'Dependências' }))
    expect(screen.getByRole('button', { name: 'Dependências' })).toHaveAttribute('aria-pressed', 'true')
    expect(router.state.location.search).toBe('?visao=grafo')
    await user.click(screen.getByRole('button', { name: 'Trilha' }))
    expect(router.state.location.search).toBe('')
    expect(screen.getByRole('list', { name: 'Trilha do tronco comum' })).toBeInTheDocument()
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

describe('roadmap — Trilha: tópicos e painel', () => {
  it('cada tópico mostra seu estado de progresso no nome acessível', async () => {
    setup()
    renderApp('/roadmap')
    expect(await screen.findByRole('button', { name: /O pipeline de compilação.*Demonstrado/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Processos e syscalls.*lição planejada/ })).toBeInTheDocument()
  })

  it('abre um painel lateral com o resumo do tópico e fecha com Esc', async () => {
    setup()
    server.use(http.get('/api/curriculum/topics/compilation-pipeline', () => HttpResponse.json(topicPage)))
    const { user } = renderApp('/roadmap')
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

describe('roadmap — status e próximo passo visíveis', () => {
  it('a legenda fica em "Como ler a trilha", fechada por padrão, e lembra que pré-requisitos não bloqueiam', async () => {
    setup()
    renderApp('/roadmap')
    const legend = await screen.findByRole('list', { name: 'Legenda' })
    const details = legend.closest('details')!
    expect(details).not.toHaveAttribute('open')
    expect(details.querySelector('summary')).toHaveTextContent('Como ler a trilha')
    expect(within(details).getByText('Pré-requisitos guiam, não bloqueiam.')).toBeInTheDocument()
  })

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
    renderApp('/roadmap')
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

  it('marca o tópico sugerido como "Próximo" na Trilha, e só ele', async () => {
    setup()
    renderApp('/roadmap')
    const node = await screen.findByRole('button', { name: /Terminal e shell.*Próximo/ })
    expect(within(node).getByText('Próximo')).toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: /O pipeline de compilação/ })).queryByText('Próximo')).toBeNull()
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
    return renderApp('/roadmap')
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

describe('roadmap — Trilha: onde estou', () => {
  it('a etapa atual (a do tópico "Próximo") leva "Você está aqui"; as outras não', async () => {
    setup()
    renderApp('/roadmap')
    const here = await screen.findByText('Você está aqui')
    const current = screen.getByRole('heading', { level: 3, name: /Ferramentas e execução/ }).closest('li')!
    expect(current).toContainElement(here)
    expect(current).toHaveClass('is-current')
    for (const other of [/C e compilação/, /Sistemas operacionais/, /Fundamentos de frontend/]) {
      expect(within(screen.getByRole('heading', { level: 3, name: other }).closest('li')!).queryByText('Você está aqui')).toBeNull()
    }
  })

  it('cada cartão mostra "X/Y demonstrados"; os ramos não repetem a tag [Ramo]', async () => {
    setup()
    renderApp('/roadmap')
    await screen.findByText('Você está aqui')
    const card = (name: RegExp) => screen.getByRole('heading', { level: 3, name }).closest('li')!
    expect(card(/C e compilação/)).toHaveTextContent('1/1 demonstrados')
    expect(card(/Ferramentas e execução/)).toHaveTextContent('0/1 demonstrados')
    expect(within(card(/Fundamentos de frontend/)).queryByText('Ramo')).not.toBeInTheDocument()
  })
})

/** Roadmap com a etapa core de segurança, para a área cyber ter tronco e ramos. */
const withSecurity: Roadmap = {
  ...roadmap,
  stages: [
    // Como no conteúdo real, Red e Blue saem da etapa 14 (e de nenhuma outra coisa em comum).
    ...roadmap.stages.map((s) => (s.team ? { ...s, dependsOn: ['s14-security'] } : s)),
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

describe('roadmap — áreas e ramos Red/Blue', () => {
  it('Red Team e Blue Team são cartões irmãos fora da espinha, cada um saindo da etapa 14, sem link entre eles', async () => {
    setupAreas()
    renderApp('/roadmap')
    const trail = await screen.findByRole('list', { name: 'Trilha do tronco comum' })
    const security = within(trail).getByRole('heading', { level: 3, name: 'Etapa 14: Segurança' }).closest('li')!
    expect(within(security).getByText('Cybersecurity')).toBeInTheDocument()
    // Da etapa 14 saem dois links irmãos, um por ramo.
    const forks = within(security).getByRole('list', { name: 'Ramos que saem desta etapa' })
    expect(within(forks).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#ramo-b-red-team', '#ramo-b-blue-team'])

    const branches = within(screen.getByRole('region', { name: 'Ramos opcionais' })).getByRole('list', { name: 'Ramos opcionais' })
    const cards = within(branches)
      .getAllByRole('listitem')
      .filter((li) => li.parentElement === branches)
    expect(cards.map((c) => c.id)).toEqual(['ramo-b-frontend', 'ramo-b-red-team', 'ramo-b-blue-team'])
    const red = cards[1]!
    const blue = cards[2]!
    expect(within(red).getByRole('heading', { level: 3, name: 'Ataque autorizado' })).toBeInTheDocument()
    expect(within(blue).getByRole('heading', { level: 3, name: 'Detecção e resposta' })).toBeInTheDocument()
    for (const card of [red, blue]) {
      expect(within(card).getByText(/Sai da etapa 14:/)).toHaveTextContent('Sai da etapa 14: Segurança')
      expect(within(card).getByRole('link', { name: 'Segurança' })).toHaveAttribute('href', '#etapa-s14-security')
    }
    // Tag do time: texto visível, ícone decorativo e cor só como reforço.
    const redTag = within(red).getByText('Red Team')
    expect(redTag).toHaveClass('tag', 'team-red')
    expect(redTag.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(within(blue).getByText('Blue Team')).toHaveClass('tag', 'team-blue')
    // Cada ramo é independente: nenhum fala do outro nem aponta para ele.
    expect(within(red).queryByText(/Blue Team/)).toBeNull()
    expect(within(blue).queryByText(/Red Team/)).toBeNull()
    expect(red.querySelector('a[href="#ramo-b-blue-team"]')).toBeNull()
    expect(blue.querySelector('a[href="#ramo-b-red-team"]')).toBeNull()
    expect(within(red).getByRole('button', { name: /IDOR em lab local/ })).toBeInTheDocument()
    expect(within(blue).getByRole('button', { name: /Triagem de logs de autenticação/ })).toBeInTheDocument()
  })

  it('filtra pelo grupo de botões "Área" (aria-pressed) e pela URL (?area=cyber)', async () => {
    setupAreas()
    const { user, router } = renderApp('/roadmap?area=cyber')
    const group = await screen.findByRole('group', { name: 'Área' })
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Todas',
      'Ciência da Computação',
      'Engenharia de Software',
      'Cybersecurity',
    ])
    expect(within(group).getByRole('button', { name: 'Cybersecurity' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(group).getByRole('button', { name: 'Todas' })).toHaveAttribute('aria-pressed', 'false')
    const trail = screen.getByRole('list', { name: 'Trilha do tronco comum' })
    expect(within(trail).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Etapa 14: Segurança'])
    expect(screen.queryByRole('heading', { level: 3, name: 'Fundamentos de frontend' })).toBeNull()
    expect(screen.getByRole('heading', { level: 3, name: 'Ataque autorizado' })).toBeInTheDocument()

    await user.click(within(group).getByRole('button', { name: 'Todas' }))
    expect(router.state.location.search).toBe('')
    expect(within(group).getByRole('button', { name: 'Todas' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { level: 3, name: /Ferramentas e execução/ })).toBeInTheDocument()

    await user.click(within(group).getByRole('button', { name: 'Engenharia de Software' }))
    expect(router.state.location.search).toBe('?area=se')
    // Sem etapa do tronco na área, a região do tronco some; a etapa de saída vira texto, sem link quebrado.
    expect(screen.queryByRole('region', { name: 'Tronco comum' })).toBeNull()
    const frontend = screen.getByRole('heading', { level: 3, name: 'Fundamentos de frontend' }).closest('li')!
    expect(within(frontend).getByText(/Sai da etapa 1:/)).toHaveTextContent('Sai da etapa 1: Ferramentas e execução')
    expect(within(frontend).queryByRole('link', { name: 'Ferramentas e execução' })).toBeNull()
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
