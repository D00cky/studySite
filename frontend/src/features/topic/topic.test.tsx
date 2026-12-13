import { screen, waitFor, within } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import type { Evidence, MyReviews, ReviewRequest, TopicWorkspace } from '../../api/types'
import { course, emptyWorkspace, me, topicPage } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

let workspace: TopicWorkspace

function setup(overrides: Partial<TopicWorkspace> = {}, page = topicPage) {
  workspace = { ...emptyWorkspace, ...overrides }
  server.use(...signedIn())
  server.use(
    http.get('/api/curriculum/topics/compilation-pipeline', () => HttpResponse.json(page)),
    http.get('/api/me/topics/compilation-pipeline', () => HttpResponse.json(workspace)),
  )
}

const evidence: Evidence = {
  id: 'e1', userId: 'u-lia', authorName: 'Lia', topicId: 'compilation-pipeline', kind: 'repository',
  title: 'Etapas do pipeline', body: '', url: 'https://example.test/repo', visibility: 'private',
  createdAt: '2026-10-18T10:00:00Z', updatedAt: '2026-10-18T10:00:00Z',
}

describe('página de tópico — conteúdo', () => {
  it('mostra o essencial primeiro e o resto em seções expansíveis (fora a explicação)', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    expect(await screen.findByRole('heading', { level: 1, name: 'O pipeline de compilação' })).toBeInTheDocument()
    expect(screen.getByText('Separar e observar cada etapa.')).toBeInTheDocument()
    expect(screen.getByText(/economiza horas/)).toBeInTheDocument()
    for (const section of ['Equívocos comuns', 'Exercício: Parar em cada etapa', 'Experimento: Comparar níveis de otimização', 'Perguntas para explicar', 'Como saber que terminei']) {
      const summary = screen.getByText(section, { selector: 'summary' })
      expect(summary.closest('details')).not.toHaveAttribute('open')
    }
  })

  it('renderiza código inline no primeiro passo e na dica da previsão', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    expect(await screen.findByText('gcc -c hello.c', { selector: 'code' })).toBeInTheDocument()
    const hint = screen.getByLabelText('Sua previsão').getAttribute('aria-describedby')!
    expect(document.getElementById(hint)!.querySelector('code')).toHaveTextContent('-E')
  })

  it('as caixas de texto sugerem o que escrever', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    expect(await screen.findByLabelText('Sua previsão')).toHaveAttribute('placeholder', expect.stringMatching(/^Eu espero que/))
    expect(screen.getByLabelText('O que a evidência mostra')).toHaveAttribute('placeholder', expect.stringContaining('saída'))
  })

  it('tem abas de navegação com nomes em português, sem nomes de arquivo', async () => {
    const video = { ...topicPage.startResource!, id: 'v1', title: 'Aula', format: 'video' as const, url: 'https://www.youtube.com/watch?v=abc123XYZ_0' }
    const book = { ...topicPage.startResource!, id: 'b1', title: 'Livro', format: 'book' as const }
    setup({}, { ...topicPage, videos: [video], books: [book] })
    renderApp('/topicos/compilation-pipeline')
    const tabs = await screen.findByRole('navigation', { name: 'Nesta lição' })
    const links = within(tabs).getAllByRole('link')
    expect(links.map((l) => l.textContent)).toEqual(['Objetivo', 'Kit', 'Comece', 'Vídeos', 'Prática', 'Livros'])
    expect(within(tabs).getByRole('link', { name: 'Kit' })).toHaveAttribute('href', '#kit-title')
    expect(within(tabs).getByRole('link', { name: 'Prática' })).toHaveAttribute('href', '#trabalho')
    for (const l of links) expect(document.getElementById(l.getAttribute('href')!.slice(1))).not.toBeNull()
  })

  it('mostra onde o tópico está: área, etapa e tópico', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    const trail = await screen.findByRole('navigation', { name: 'Você está em' })
    const items = within(trail).getAllByRole('listitem')
    expect(items.map((i) => i.textContent)).toEqual(['Tronco comum', 'Etapa 3: C e compilação', 'O pipeline de compilação'])
    expect(within(trail).getByRole('link', { name: 'Etapa 3: C e compilação' })).toHaveAttribute('href', '/roadmap')
    expect(within(trail).getByText('O pipeline de compilação')).toHaveAttribute('aria-current', 'page')
  })

  it('num ramo, a área é "Ramo" e a etapa aparece sem repetir o prefixo', async () => {
    setup({}, { ...topicPage, stage: { ...topicPage.stage, id: 'b-frontend', kind: 'branch', order: 101, title: 'Ramo: fundamentos de frontend' } })
    renderApp('/topicos/compilation-pipeline')
    const trail = await screen.findByRole('navigation', { name: 'Você está em' })
    expect(within(trail).getAllByRole('listitem').map((i) => i.textContent)).toEqual(['Ramo', 'Fundamentos de frontend', 'O pipeline de compilação'])
  })

  it('no DOM, o trabalho vem depois do essencial e antes da referência', async () => {
    const video = { ...topicPage.startResource!, id: 'v1', title: 'Aula', format: 'video' as const, url: 'https://www.youtube.com/watch?v=abc123XYZ_0' }
    const book = { ...topicPage.startResource!, id: 'b1', title: 'Livro', format: 'book' as const }
    const extra = { ...topicPage.startResource!, id: 'x1', title: 'Material extra' }
    setup({}, { ...topicPage, videos: [video], books: [book], moreResources: [extra] })
    renderApp('/topicos/compilation-pipeline')
    const work = await screen.findByRole('complementary', { name: 'Seu trabalho neste tópico' })
    const before = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    for (const name of [/Kit mínimo/, 'Comece por aqui', 'Assista']) expect(before(screen.getByRole('region', { name }), work)).toBe(true)
    for (const name of ['Livros de referência', 'Mais para aprofundar']) expect(before(work, screen.getByRole('region', { name }))).toBe(true)
    expect(before(work, screen.getByText(/Aprofundamento/, { selector: 'summary' }))).toBe(true)
  })

  it('a explicação começa aberta e a previsão do exercício aparece uma vez só', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    const summary = await screen.findByText('Explicação', { selector: 'summary' })
    expect(summary.closest('details')).toHaveAttribute('open')
    await screen.findByLabelText('Sua previsão')
    expect(screen.getAllByText(/escreva que arquivo será gerado/)).toHaveLength(1)
  })

  it('orienta sobre pré-requisitos sem bloquear o acesso', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    const guidance = await screen.findByRole('region', { name: 'Antes de começar' })
    expect(within(guidance).getByRole('link', { name: 'Terminal e shell' })).toHaveAttribute('href', '/topicos/terminal-shell')
    expect(screen.getByRole('button', { name: 'Começar exercício' })).toBeEnabled()
  })

  it('avisa quando a lição detalhada ainda está planejada', async () => {
    setup({}, { ...topicPage, topic: { ...topicPage.topic, status: 'planned', exercise: undefined, experiment: undefined } })
    renderApp('/topicos/compilation-pipeline')
    expect(await screen.findByText(/lição detalhada ainda está planejada/i)).toBeInTheDocument()
  })

  it('mostra o recurso inicial com seção e verificação', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    const res = await screen.findByRole('region', { name: 'Comece por aqui' })
    expect(within(res).getByText('Overall Options (Using the GNU Compiler Collection)')).toBeInTheDocument()
    expect(within(res).getByText(/-E · -S · -c · -o/)).toBeInTheDocument()
    expect(within(res).getByText(/Link verificado em/)).toBeInTheDocument()
  })
})

describe('página de tópico — título da aba', () => {
  it('usa o nome real do tópico depois de carregar', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    await screen.findByRole('heading', { level: 1, name: 'O pipeline de compilação' })
    await waitFor(() => expect(document.title).toBe('O pipeline de compilação · StudySite'))
  })

  it('mantém o nome real ao voltar para o tópico com os dados em cache', async () => {
    setup()
    server.use(http.get('/api/me/study-sessions', () => HttpResponse.json([])))
    const { router } = renderApp('/topicos/compilation-pipeline')
    await screen.findByRole('heading', { level: 1, name: 'O pipeline de compilação' })
    await router.navigate('/')
    await waitFor(() => expect(document.title).toBe('Início · StudySite'))
    await router.navigate('/topicos/compilation-pipeline')
    await screen.findByRole('heading', { level: 1, name: 'O pipeline de compilação' })
    await waitFor(() => expect(document.title).toBe('O pipeline de compilação · StudySite'))
  })
})

describe('página de tópico — drill-down 80/20', () => {
  it('mostra o kit mínimo como um script de terminal, antes do resto da lição', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    const kit = await screen.findByRole('region', { name: /Kit mínimo/ })
    const items = within(kit).getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(within(items[0]!).getByText('gcc -Wall -Wextra -o prog prog.c', { selector: 'code' })).toBeInTheDocument()
    expect(items[0]).toHaveTextContent('Compilar e linkar com avisos ligados.')
    expect(within(items[2]!).getByText('.o', { selector: 'code' })).toBeInTheDocument()
    const startResource = screen.getByRole('region', { name: 'Comece por aqui' })
    expect(kit.compareDocumentPosition(startResource) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('mapeia o aprofundamento para depois, com quando usar e recurso', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    const summary = await screen.findByText(/Aprofundamento/, { selector: 'summary' })
    const details = summary.closest('details')!
    expect(details).not.toHaveAttribute('open')
    expect(within(details).getByText('Link-time optimization (LTO)')).toBeInTheDocument()
    expect(within(details).getByText(/builds de produção/)).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: /Overall Options/ })).toHaveAttribute('href', topicPage.startResource!.url)
    expect(within(details).getByText('Formato ELF por dentro')).toBeInTheDocument()
  })
})

describe('página de tópico — mais para aprofundar', () => {
  it('reúne, recolhidos, vídeos e materiais extras da biblioteca', async () => {
    const extraVideo = { ...topicPage.startResource!, id: 'ben-eater-x', title: 'Ben Eater — Assembly', author: 'Ben Eater', format: 'video' as const, url: 'https://www.youtube.com/watch?v=abc123XYZ_0' }
    const extraDoc = { ...topicPage.startResource!, id: 'univesp-x', title: 'UNIVESP — Compiladores', author: 'UNIVESP', language: 'pt-BR' as const }
    setup({}, { ...topicPage, moreVideos: [extraVideo], moreResources: [extraDoc] })
    renderApp('/topicos/compilation-pipeline')
    const region = await screen.findByRole('region', { name: 'Mais para aprofundar' })
    const videos = within(region).getByText(/Mais vídeos \(1\)/, { selector: 'summary' }).closest('details')!
    expect(videos).not.toHaveAttribute('open')
    expect(within(videos).getByText('Ben Eater — Assembly')).toBeInTheDocument()
    const docs = within(region).getByText(/Leituras e materiais \(1\)/, { selector: 'summary' }).closest('details')!
    expect(within(docs).getByText('UNIVESP — Compiladores')).toBeInTheDocument()
  })

  it('não mostra a seção quando a biblioteca não tem nada além da lição', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('region', { name: 'Mais para aprofundar' })).not.toBeInTheDocument()
  })
})

describe('página de tópico — cursos que cobrem o tópico', () => {
  it('lista os cursos do tópico, compactos, na parte de referência', async () => {
    let asked: string | null = null
    setup()
    server.use(
      http.get('/api/curriculum/courses', ({ request }) => {
        asked = new URL(request.url).searchParams.get('topic')
        return HttpResponse.json([{ ...course, access: 'audit', certificate: 'paid' }])
      }),
    )
    renderApp('/topicos/compilation-pipeline')
    const region = await screen.findByRole('region', { name: 'Cursos que cobrem este tópico' })
    expect(asked).toBe('compilation-pipeline')
    const link = await within(region).findByRole('link', { name: 'Abrir curso: CS50x: Introduction to Computer Science (abre em nova aba)' })
    expect(link).toHaveAttribute('href', 'https://cs50.harvard.edu/x/')
    expect(within(region).getByText(/Harvard · Inglês · Auditoria grátis/)).toBeInTheDocument()
    expect(within(region).getByRole('link', { name: 'Ver todos os cursos' })).toHaveAttribute('href', '/cursos')
    // Fica com a referência, depois da área de trabalho, junto de "Mais para aprofundar".
    const work = screen.getByRole('complementary', { name: 'Seu trabalho neste tópico' })
    expect(work.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('sem cursos para o tópico, a seção não aparece', async () => {
    let asked = false
    setup()
    server.use(
      http.get('/api/curriculum/courses', () => {
        asked = true
        return HttpResponse.json([])
      }),
    )
    renderApp('/topicos/compilation-pipeline')
    await screen.findByRole('heading', { level: 1, name: 'O pipeline de compilação' })
    await waitFor(() => expect(asked).toBe(true))
    expect(screen.queryByRole('region', { name: 'Cursos que cobrem este tópico' })).not.toBeInTheDocument()
  })
})

describe('página de tópico — livros de referência', () => {
  const book = {
    ...topicPage.startResource!, id: 'csapp-cap7-linking', title: 'Computer Systems: A Programmer\'s Perspective — Chapter 7: Linking',
    author: 'Randal E. Bryant e David R. O\'Hallaron', format: 'book' as const, access: 'paid' as const, section: '7 Linking',
  }
  const free = { ...book, id: 'free-book', title: 'Livro aberto', access: 'free' as const, section: undefined }

  it('lista os livros com capítulo e tipo de acesso', async () => {
    setup({}, { ...topicPage, books: [book, free] })
    renderApp('/topicos/compilation-pipeline')
    const section = await screen.findByRole('region', { name: 'Livros de referência' })
    const item = within(section).getByText(/Chapter 7: Linking/).closest('li')!
    expect(within(item).getByText(/7 Linking/)).toBeInTheDocument()
    expect(within(item).getByText('Pago')).toBeInTheDocument()
    expect(within(section).getByText('Livro aberto').closest('li')!).toHaveTextContent('Gratuito')
    expect(within(section).getByText(/biblioteca/i)).toBeInTheDocument()
  })

  it('não mostra a seção quando não há livros', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('region', { name: 'Livros de referência' })).not.toBeInTheDocument()
  })
})

describe('página de tópico — vídeos', () => {
  const video = {
    ...topicPage.startResource!, id: 'cs61c-call', title: 'Lecture 12: Compilation, Assembly, Linking',
    author: 'UC Berkeley CS61C', url: 'https://www.youtube.com/watch?v=abc123XYZ_0', format: 'video' as const,
  }
  const playlist = { ...video, id: 'cs162-playlist', title: 'CS162 Lectures', url: 'https://www.youtube.com/playlist?list=PLxyz' }

  it('lista os vídeos com título e autor e só carrega o player ao clicar', async () => {
    setup({}, { ...topicPage, videos: [video, playlist] })
    const { user } = renderApp('/topicos/compilation-pipeline')
    const section = await screen.findByRole('region', { name: 'Assista' })
    expect(within(section).getByText('Lecture 12: Compilation, Assembly, Linking')).toBeInTheDocument()
    expect(within(section).getAllByText('UC Berkeley CS61C').length).toBeGreaterThan(0)
    expect(section.querySelector('iframe')).toBeNull()
    await user.click(within(section).getByRole('button', { name: 'Assistir: Lecture 12: Compilation, Assembly, Linking' }))
    const frame = section.querySelector('iframe')!
    expect(frame.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/abc123XYZ_0?autoplay=1')
    expect(frame).toHaveAttribute('title', 'Lecture 12: Compilation, Assembly, Linking')
    expect(within(section).getByRole('link', { name: /CS162 Lectures/ })).toHaveAttribute('href', 'https://www.youtube.com/playlist?list=PLxyz')
  })

  it('abre o player no minuto do trecho indicado', async () => {
    const segment = { ...video, id: 'seg', title: 'Aula — 23:10 Linking', url: 'https://www.youtube.com/watch?v=abc123XYZ_0&t=1390s', section: '23:10 Linking' }
    setup({}, { ...topicPage, videos: [segment] })
    const { user } = renderApp('/topicos/compilation-pipeline')
    const section = await screen.findByRole('region', { name: 'Assista' })
    expect(within(section).getByText(/a partir de 23:10/)).toBeInTheDocument()
    await user.click(within(section).getByRole('button', { name: /Assistir/ }))
    expect(section.querySelector('iframe')!.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/abc123XYZ_0?start=1390&autoplay=1')
  })

  it('não mostra a seção quando o tópico não tem vídeos', async () => {
    setup({}, { ...topicPage, videos: [] })
    renderApp('/topicos/compilation-pipeline')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('region', { name: 'Assista' })).not.toBeInTheDocument()
  })
})

describe('página de tópico — registros', () => {
  it('registra que abriu o recurso, deixando claro que isso não é domínio', async () => {
    let body: unknown
    setup()
    server.use(
      http.post('/api/me/resource-events', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ id: 're1' }, { status: 201 })
      }),
    )
    const { user } = renderApp('/topicos/compilation-pipeline')
    const res = await screen.findByRole('region', { name: 'Comece por aqui' })
    expect(within(res).getByText(/não conta como domínio/i)).toBeInTheDocument()
    await user.click(within(res).getByRole('button', { name: 'Marcar como lido' }))
    expect(body).toEqual({ resourceId: 'gcc-overall-options', topicId: 'compilation-pipeline', kind: 'finished' })
  })

  it('abrir um recurso confirma num status honesto, só naquele recurso', async () => {
    const bodies: unknown[] = []
    const extra = { ...topicPage.startResource!, id: 'x1', title: 'Material extra', url: 'https://example.test/extra' }
    setup({}, { ...topicPage, moreResources: [extra] })
    server.use(
      http.post('/api/me/resource-events', async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json({ id: 're1' }, { status: 201 })
      }),
    )
    const { user } = renderApp('/topicos/compilation-pipeline')
    const start = await screen.findByRole('region', { name: 'Comece por aqui' })
    const more = screen.getByRole('region', { name: 'Mais para aprofundar' })
    await user.click(within(more).getByRole('link', { name: /^Abrir recurso: Material extra/ }))
    expect(bodies).toEqual([{ resourceId: 'x1', topicId: 'compilation-pipeline', kind: 'opened' }])
    expect(await within(more).findByText('Abertura registrada. Abrir não conta como estudo concluído.')).toHaveAttribute('role', 'status')
    expect(within(start).queryByText(/registrad/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Registrado.')).not.toBeInTheDocument()
    expect(within(start).getByRole('button', { name: 'Marcar como lido' })).toBeEnabled()
  })

  it('"Marcar como lido" tem confirmação própria, separada da abertura', async () => {
    setup()
    server.use(http.post('/api/me/resource-events', () => HttpResponse.json({ id: 're1' }, { status: 201 })))
    const { user } = renderApp('/topicos/compilation-pipeline')
    const start = await screen.findByRole('region', { name: 'Comece por aqui' })
    await user.click(within(start).getByRole('button', { name: 'Marcar como lido' }))
    expect(await within(start).findByText(/^Leitura registrada\./)).toHaveAttribute('role', 'status')
    expect(within(start).queryByText(/Abertura registrada/)).not.toBeInTheDocument()
  })

  it('a coluna de trabalho tem um só botão primário, o do passo atual', async () => {
    const primaries = async () => {
      const work = await screen.findByRole('complementary', { name: 'Seu trabalho neste tópico' })
      await within(work).findByRole('form', { name: 'Registrar evidência' })
      return within(work)
        .getAllByRole('button')
        .filter((b) => !/button-(secondary|quiet)|copy-button/.test(b.className) && b.getAttribute('role') !== 'tab')
        .map((b) => b.textContent)
    }
    const base = { topicId: 'compilation-pipeline', exerciseId: 'ex-pipeline-stages', startedAt: '', updatedAt: '' }

    setup()
    const a = renderApp('/topicos/compilation-pipeline')
    expect(await primaries()).toEqual(['Começar exercício'])
    a.unmount()

    setup({ attempts: [{ ...base, id: 'a1', status: 'in_progress' }] })
    const b = renderApp('/topicos/compilation-pipeline')
    expect(await primaries()).toEqual(['Concluir tentativa'])
    b.unmount()

    setup({ attempts: [{ ...base, id: 'a1', status: 'submitted' }] })
    renderApp('/topicos/compilation-pipeline')
    expect(await primaries()).toEqual(['Salvar evidência'])
  })

  it('começa o exercício registrando a previsão', async () => {
    let body: unknown
    setup()
    server.use(
      http.post('/api/me/attempts', async ({ request }) => {
        body = await request.json()
        workspace = {
          ...workspace,
          attempts: [{ id: 'a1', topicId: 'compilation-pipeline', exerciseId: 'ex-pipeline-stages', prediction: '-c gera .o', status: 'in_progress', startedAt: '', updatedAt: '' }],
        }
        return HttpResponse.json({ id: 'a1' }, { status: 201 })
      }),
    )
    const { user } = renderApp('/topicos/compilation-pipeline')
    await user.type(await screen.findByLabelText('Sua previsão'), '-c gera .o')
    await user.click(screen.getByRole('button', { name: 'Começar exercício' }))
    expect(body).toEqual({ topicId: 'compilation-pipeline', prediction: '-c gera .o' })
    expect(await screen.findByRole('heading', { name: 'Tentativa em andamento' })).toBeInTheDocument()
  })

  it('a previsão da tentativa, ativa ou anterior, passa pelo markdown: crase vira código', async () => {
    const base = { topicId: 'compilation-pipeline', exerciseId: 'ex-pipeline-stages', startedAt: '', updatedAt: '' }
    setup({
      attempts: [
        { ...base, id: 'a2', status: 'in_progress', prediction: 'Espero que `-c` pare antes do linker' },
        { ...base, id: 'a1', status: 'submitted', prediction: 'Achei que `-E` gerasse `.o`' },
      ],
    })
    renderApp('/topicos/compilation-pipeline')
    const panel = await screen.findByRole('region', { name: 'Tentativa em andamento' })
    expect((await within(panel).findByText('-c')).tagName).toBe('CODE')
    expect(within(panel).getByText('-E').tagName).toBe('CODE')
    expect(within(panel).getByText('.o').tagName).toBe('CODE')
    // O prompt da IA e a dica do editor mostram markdown cru de propósito; a previsão não.
    expect(within(panel).getByText('Sua previsão:').parentElement).not.toHaveTextContent('`')
    expect(within(panel).getByText('-E').closest('li')).not.toHaveTextContent('`')
  })

  it('as tentativas anteriores mostram o status como tag (texto, ícone e cor)', async () => {
    const base = { topicId: 'compilation-pipeline', exerciseId: 'ex-pipeline-stages', startedAt: '', updatedAt: '' }
    setup({ attempts: [{ ...base, id: 'a1', status: 'submitted' }, { ...base, id: 'a0', status: 'abandoned' }] })
    renderApp('/topicos/compilation-pipeline')
    const panel = await screen.findByRole('region', { name: 'Exercício' })
    for (const label of ['Concluída', 'Abandonada']) {
      const tag = await within(panel).findByText(label)
      expect(tag).toHaveClass('tag')
      expect(tag.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
    expect(within(panel).getByText('Concluída')).toHaveClass('tag-success')
  })

  it('salva evidência ligada à tentativa, com assistência de IA', async () => {
    let body: unknown
    setup({
      attempts: [{ id: 'a1', topicId: 'compilation-pipeline', exerciseId: 'ex-pipeline-stages', status: 'in_progress', startedAt: '', updatedAt: '' }],
    })
    server.use(
      http.post('/api/evidence', async ({ request }) => {
        body = await request.json()
        workspace = { ...workspace, evidence: [evidence] }
        return HttpResponse.json(evidence, { status: 201 })
      }),
    )
    const { user } = renderApp('/topicos/compilation-pipeline')
    const form = await screen.findByRole('form', { name: 'Registrar evidência' })
    await user.type(within(form).getByLabelText('Título'), 'Etapas do pipeline')
    await user.selectOptions(within(form).getByLabelText('Tipo'), 'repository')
    await user.type(within(form).getByLabelText('Link'), 'https://example.test/repo')
    await user.type(within(form).getByLabelText(/O que a evidência mostra/), 'Saídas de file e nm')
    await user.type(within(form).getByLabelText(/Assistência de IA/), 'Pedi explicação do erro')
    await user.click(within(form).getByRole('button', { name: 'Salvar evidência' }))
    expect(body).toEqual({
      topicId: 'compilation-pipeline', attemptId: 'a1', kind: 'repository', title: 'Etapas do pipeline',
      url: 'https://example.test/repo', body: 'Saídas de file e nm', aiAssistance: 'Pedi explicação do erro', visibility: 'private',
    })
    expect(await screen.findByText('Etapas do pipeline', { selector: 'strong' })).toBeInTheDocument()
  })

  it('concluir a tentativa leva ao formulário de evidência, que salva ligado a ela', async () => {
    let patch: unknown
    let body: { attemptId?: string } | undefined
    setup({
      attempts: [{ id: 'a1', topicId: 'compilation-pipeline', exerciseId: 'ex-pipeline-stages', status: 'in_progress', startedAt: '', updatedAt: '2026-10-18T10:00:00Z' }],
    })
    server.use(
      http.patch('/api/me/attempts/a1', async ({ request }) => {
        patch = await request.json()
        workspace = { ...workspace, attempts: [{ ...workspace.attempts[0]!, status: 'submitted', updatedAt: '2026-10-18T11:00:00Z' }] }
        return HttpResponse.json(workspace.attempts[0])
      }),
      http.post('/api/evidence', async ({ request }) => {
        body = (await request.json()) as typeof body
        workspace = { ...workspace, evidence: [evidence] }
        return HttpResponse.json(evidence, { status: 201 })
      }),
    )
    const { user } = renderApp('/topicos/compilation-pipeline')
    await user.click(await screen.findByRole('button', { name: 'Concluir tentativa' }))
    expect(patch).toMatchObject({ status: 'submitted' })
    const form = screen.getByRole('form', { name: 'Registrar evidência' })
    await waitFor(() => expect(within(form).getByLabelText('Título')).toHaveFocus())
    await screen.findByRole('heading', { name: 'Exercício' })
    await user.type(within(form).getByLabelText('Título'), 'Etapas do pipeline')
    await user.click(within(form).getByRole('button', { name: 'Salvar evidência' }))
    expect(body?.attemptId).toBe('a1')
    expect(await within(form).findByRole('status')).toHaveTextContent('Evidência salva')
  })

  it('concluir confirma num status e o formulário diz a que tentativa a evidência fica ligada', async () => {
    setup({
      attempts: [{ id: 'a1', topicId: 'compilation-pipeline', exerciseId: 'ex-pipeline-stages', status: 'in_progress', startedAt: '2026-10-18T10:00:00Z', updatedAt: '2026-10-18T10:00:00Z' }],
    })
    server.use(
      http.patch('/api/me/attempts/a1', () => {
        workspace = { ...workspace, attempts: [{ ...workspace.attempts[0]!, status: 'submitted' }] }
        return HttpResponse.json(workspace.attempts[0])
      }),
    )
    const { user } = renderApp('/topicos/compilation-pipeline')
    const form = await screen.findByRole('form', { name: 'Registrar evidência' })
    expect(within(form).getByText(/Fica ligada à tentativa de 18 de out/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Concluir tentativa' }))
    const status = await screen.findByText('Tentativa concluída. Registre a evidência do que você fez.')
    expect(status).toHaveAttribute('role', 'status')
    await screen.findByRole('heading', { name: 'Exercício' })
    expect(status).toBeInTheDocument()
  })

  it('"Salvar anotações" não move o foco', async () => {
    let saved = false
    setup({
      attempts: [{ id: 'a1', topicId: 'compilation-pipeline', exerciseId: 'ex-pipeline-stages', status: 'in_progress', startedAt: '', updatedAt: '' }],
    })
    server.use(
      http.patch('/api/me/attempts/a1', async ({ request }) => {
        saved = true
        return HttpResponse.json({ ...workspace.attempts[0], ...((await request.json()) as object) })
      }),
    )
    const { user } = renderApp('/topicos/compilation-pipeline')
    const button = await screen.findByRole('button', { name: 'Salvar anotações' })
    await user.click(button)
    await waitFor(() => expect(saved).toBe(true))
    await waitFor(() => expect(button).toBeEnabled())
    expect(button).toHaveFocus()
  })

  it('"Evidência salva" some quando a pessoa volta a digitar', async () => {
    setup()
    server.use(http.post('/api/evidence', () => HttpResponse.json(evidence, { status: 201 })))
    const { user } = renderApp('/topicos/compilation-pipeline')
    const form = await screen.findByRole('form', { name: 'Registrar evidência' })
    await user.type(within(form).getByLabelText('Título'), 'Etapas')
    await user.click(within(form).getByRole('button', { name: 'Salvar evidência' }))
    expect(await within(form).findByText('Evidência salva')).toBeInTheDocument()
    await user.type(within(form).getByLabelText('Título'), 'Outra')
    expect(within(form).queryByText('Evidência salva')).not.toBeInTheDocument()
  })

  it('sem tentativa ativa, a evidência se liga à tentativa concluída mais recente', async () => {
    let body: { attemptId?: string } | undefined
    const base = { topicId: 'compilation-pipeline', exerciseId: 'ex-pipeline-stages', startedAt: '' }
    setup({
      attempts: [
        { ...base, id: 'a-velha', status: 'submitted', updatedAt: '2026-10-01T10:00:00Z' },
        { ...base, id: 'a-abandonada', status: 'abandoned', updatedAt: '2026-10-20T10:00:00Z' },
        { ...base, id: 'a-nova', status: 'submitted', updatedAt: '2026-10-15T10:00:00Z' },
      ],
    })
    server.use(
      http.post('/api/evidence', async ({ request }) => {
        body = (await request.json()) as typeof body
        return HttpResponse.json(evidence, { status: 201 })
      }),
    )
    const { user } = renderApp('/topicos/compilation-pipeline')
    const form = await screen.findByRole('form', { name: 'Registrar evidência' })
    await user.type(within(form).getByLabelText('Título'), 'Etapas do pipeline')
    await user.click(within(form).getByRole('button', { name: 'Salvar evidência' }))
    await waitFor(() => expect(body?.attemptId).toBe('a-nova'))
  })

  it('pede revisão de uma evidência ao grupo', async () => {
    let body: unknown
    setup({ evidence: [evidence] })
    server.use(
      http.post('/api/evidence/e1/review-requests', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ request: { id: 'r1' } }, { status: 201 })
      }),
    )
    const { user } = renderApp('/topicos/compilation-pipeline')
    await user.click(await screen.findByRole('button', { name: 'Pedir revisão' }))
    await user.type(screen.getByLabelText('O que você quer que revisem?'), 'Minha explicação do linking está certa?')
    await user.click(screen.getByRole('button', { name: 'Enviar pedido' }))
    expect(body).toEqual({ groupId: 'g1', question: 'Minha explicação do linking está certa?' })
    expect(await screen.findByRole('link', { name: 'Ver pedido de revisão' })).toHaveAttribute('href', '/revisoes/r1')
  })

  it('depois de pedir revisão, confirma num status estável, troca para a tag e foca o link do pedido', async () => {
    const open: ReviewRequest = {
      id: 'r1', groupId: 'g1', evidenceId: 'e1', evidenceTitle: 'Etapas do pipeline', topicId: 'compilation-pipeline',
      requesterId: 'u-lia', requesterName: 'Lia', question: '', status: 'open', createdAt: '', updatedAt: '',
    }
    let requested: ReviewRequest[] = []
    setup({ evidence: [evidence] })
    server.use(
      http.get('/api/me/review-requests', () => HttpResponse.json({ requested, toReview: [] } satisfies MyReviews)),
      http.post('/api/evidence/e1/review-requests', () => {
        requested = [open]
        return HttpResponse.json({ request: open }, { status: 201 })
      }),
    )
    const { user } = renderApp('/topicos/compilation-pipeline')
    const panel = await screen.findByRole('region', { name: 'Evidências' })
    await user.click(await within(panel).findByRole('button', { name: 'Pedir revisão' }))
    await user.click(within(panel).getByRole('button', { name: 'Enviar pedido' }))
    expect(await within(panel).findByText('Aguardando revisão')).toHaveClass('tag')
    expect(within(panel).getByText('Revisão pedida.')).toHaveAttribute('role', 'status')
    const link = within(panel).getByRole('link', { name: 'Ver pedido de revisão' })
    expect(link).toHaveAttribute('href', '/revisoes/r1')
    await waitFor(() => expect(link).toHaveFocus())
  })

  it('não oferece "Pedir revisão" enquanto os pedidos ainda carregam', async () => {
    setup({ evidence: [evidence] })
    server.use(
      http.get('/api/me/review-requests', async () => {
        await delay(150)
        return HttpResponse.json({ requested: [], toReview: [] } satisfies MyReviews)
      }),
    )
    renderApp('/topicos/compilation-pipeline')
    const panel = await screen.findByRole('region', { name: 'Evidências' })
    expect(within(panel).getByText('Etapas do pipeline', { selector: 'strong' })).toBeInTheDocument()
    expect(within(panel).queryByRole('button', { name: 'Pedir revisão' })).not.toBeInTheDocument()
    expect(await within(panel).findByRole('button', { name: 'Pedir revisão' })).toBeInTheDocument()
  })

  it('evidência com pedido aberto mostra o status e o link do pedido, sem pedir de novo', async () => {
    const open: ReviewRequest = {
      id: 'r7', groupId: 'g1', evidenceId: 'e1', evidenceTitle: 'Etapas do pipeline', topicId: 'compilation-pipeline',
      requesterId: 'u-lia', requesterName: 'Lia', question: '', status: 'open', createdAt: '', updatedAt: '',
    }
    setup({ evidence: [evidence] })
    server.use(http.get('/api/me/review-requests', () => HttpResponse.json({ requested: [open], toReview: [] } satisfies MyReviews)))
    renderApp('/topicos/compilation-pipeline')
    const panel = await screen.findByRole('region', { name: 'Evidências' })
    expect(await within(panel).findByText('Aguardando revisão')).toHaveClass('tag')
    expect(within(panel).getByRole('link', { name: 'Ver pedido de revisão' })).toHaveAttribute('href', '/revisoes/r7')
    expect(within(panel).queryByRole('button', { name: 'Pedir revisão' })).not.toBeInTheDocument()
  })

  it('pedido encerrado não esconde "Pedir revisão"; um pedido novo depois dele vale sobre o encerrado', async () => {
    const base: ReviewRequest = {
      id: 'r-velho', groupId: 'g1', evidenceId: 'e1', evidenceTitle: 'Etapas do pipeline', topicId: 'compilation-pipeline',
      requesterId: 'u-lia', requesterName: 'Lia', question: '', status: 'closed', createdAt: '', updatedAt: '',
    }
    setup({ evidence: [evidence] })
    let requested: ReviewRequest[] = [base]
    server.use(http.get('/api/me/review-requests', () => HttpResponse.json({ requested, toReview: [] } satisfies MyReviews)))
    const first = renderApp('/topicos/compilation-pipeline')
    const panel = await screen.findByRole('region', { name: 'Evidências' })
    expect(await within(panel).findByRole('button', { name: 'Pedir revisão' })).toBeInTheDocument()
    expect(within(panel).queryByText('Encerrada')).not.toBeInTheDocument()
    first.unmount()

    // O backend ordena do mais recente para o mais antigo.
    requested = [{ ...base, id: 'r-novo', status: 'changes_requested' }, base]
    renderApp('/topicos/compilation-pipeline')
    const again = await screen.findByRole('region', { name: 'Evidências' })
    expect(await within(again).findByText('Mudanças pedidas')).toHaveClass('tag')
    expect(within(again).getByRole('link', { name: 'Ver pedido de revisão' })).toHaveAttribute('href', '/revisoes/r-novo')
  })

  it('registra autoavaliação', async () => {
    let body: unknown
    setup()
    server.use(
      http.post('/api/me/self-assessments', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ id: 'sa1' }, { status: 201 })
      }),
    )
    const { user } = renderApp('/topicos/compilation-pipeline')
    await user.click(await screen.findByLabelText(/Explico/))
    await user.click(screen.getByRole('button', { name: 'Salvar autoavaliação' }))
    expect(body).toEqual({ topicId: 'compilation-pipeline', level: 2 })
  })
})

describe('página de tópico — troca de idioma', () => {
  afterEach(() => localStorage.clear())

  it('trocar o idioma não apaga o rascunho digitado em "Sua previsão"', async () => {
    setup()
    // Perfil com estado: o PATCH grava o locale; o currículo em en chega com atraso.
    let profile = { ...me }
    server.use(
      http.get('/api/auth/me', () => HttpResponse.json(profile)),
      http.patch('/api/auth/me', async ({ request }) => {
        profile = { ...profile, ...((await request.json()) as object) }
        return HttpResponse.json(profile)
      }),
      http.get('/api/curriculum/topics/compilation-pipeline', async ({ request }) => {
        if (new URL(request.url).searchParams.get('lang') === 'en') await delay(50)
        return HttpResponse.json(topicPage)
      }),
    )
    const { user, queryClient } = renderApp('/topicos/compilation-pipeline')
    await user.type(await screen.findByLabelText('Sua previsão'), 'gera um .o')

    await user.click(screen.getByRole('button', { name: 'Idioma: Português' }))
    await user.click(screen.getByRole('button', { name: 'English' }))
    // Espera o tópico em en chegar (a página não pode ter desmontado no meio).
    await waitFor(() => expect(queryClient.getQueryData(['curriculum', 'topic', 'compilation-pipeline', 'en'])).toBeDefined())
    expect(screen.getByLabelText('Your prediction')).toHaveValue('gera um .o')
  })
})

describe('página de tópico — intro do exercício', () => {
  it('título que termina em "?" não ganha um ponto a mais ("?.")', async () => {
    setup({}, { ...topicPage, topic: { ...topicPage.topic, exercise: { ...topicPage.topic.exercise!, title: 'O que o programa recebe?' } } })
    renderApp('/topicos/compilation-pipeline')
    const exercise = await screen.findByRole('region', { name: 'Exercício' })
    const intro = within(exercise).getByText(/^O que o programa recebe\?/)
    expect(intro.textContent).toBe('O que o programa recebe? Antes de qualquer ferramenta, escreva o que você espera.')
  })

  it('título sem pontuação final ganha o ponto', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    const exercise = await screen.findByRole('region', { name: 'Exercício' })
    expect(within(exercise).getByText(/^Parar em cada etapa/).textContent).toBe('Parar em cada etapa. Antes de qualquer ferramenta, escreva o que você espera.')
  })
})
