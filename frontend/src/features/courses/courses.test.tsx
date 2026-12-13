import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { Course } from '../../api/types'
import { continueView, course } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

// Quatro cursos: dois em inglês e dois em português, um de cada tipo de acesso, um pendente
// e um que cobre duas etapas (não pode aparecer duas vezes).
const ptOpen: Course = {
  ...course,
  id: 'unicamp-shell',
  title: 'Shell para iniciantes',
  institution: 'Unicamp',
  platform: 'youtube',
  url: 'https://example.test/shell',
  language: 'pt-BR',
  access: 'free-enrollment',
  certificate: undefined,
  effort: undefined,
  stages: ['s01-tools'],
  topics: ['terminal-shell'],
  units: [],
  why: 'Terminal do zero, em português.',
}
const audit: Course = {
  ...course,
  id: 'mitx-os',
  title: 'Sistemas operacionais (MITx)',
  institution: 'MIT',
  url: 'https://example.test/os',
  access: 'audit',
  stages: ['s07-operating-systems'],
  topics: ['processes-syscalls'],
  units: [],
  caveat: 'O acesso grátis pode não incluir as provas; confira antes de se inscrever.',
}
const pending: Course = {
  ...course,
  id: 'usp-c',
  title: 'Introdução a C (USP)',
  institution: 'USP',
  url: 'https://example.test/c',
  language: 'pt-BR',
  access: 'audit',
  // Fora de ordem de propósito: o card lista as etapas na ordem do currículo.
  stages: ['s03-c-compilation', 's01-tools'],
  topics: ['compilation-pipeline'],
  units: [],
  caveat: 'Gratuidade não confirmada.',
  verification: { status: 'pending' },
}
const courses = [course, ptOpen, audit, pending]

function setup(list: Course[] = courses) {
  server.use(...signedIn())
  server.use(
    http.get('/api/me/study-sessions', () => HttpResponse.json([])),
    http.get('/api/curriculum/courses', () => HttpResponse.json(list)),
    // A etapa atual segue o tópico sugerido, como em "Onde você está": aqui, a etapa 3.
    http.get('/api/me/continue', () =>
      HttpResponse.json({
        ...continueView,
        suggestedTopic: { topicId: 'compilation-pipeline', title: 'O pipeline de compilação', reason: 'Próximo.' },
      }),
    ),
  )
}

const openLinks = () => screen.queryAllByRole('link', { name: /^Abrir curso: / })

describe('página de cursos', () => {
  it('tem título, introdução e explica que o StudySite não substitui o curso', async () => {
    setup()
    renderApp('/cursos')
    expect(await screen.findByRole('heading', { level: 1, name: 'Cursos' })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Cursos · StudySite'))
    expect(screen.getByText(/cursos completos e gratuitos para seguir junto com o roadmap/i)).toBeInTheDocument()
    expect(screen.getByText(/não substitui o curso/i)).toBeInTheDocument()
  })

  it('filtrar por idioma reduz a lista e reflete na URL', async () => {
    setup()
    const { user, router } = renderApp('/cursos')
    await waitFor(() => expect(openLinks()).toHaveLength(4))
    await user.selectOptions(screen.getByLabelText('Idioma'), 'Português')
    await waitFor(() => expect(openLinks()).toHaveLength(2))
    expect(new URLSearchParams(router.state.location.search).get('idioma')).toBe('pt-BR')
    expect(screen.getByRole('link', { name: 'Abrir curso: Shell para iniciantes (abre em nova aba)' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Abrir curso: CS50x/ })).not.toBeInTheDocument()
  })

  it('lê os filtros da URL, com rótulos humanos para o acesso', async () => {
    setup()
    renderApp('/cursos?acesso=audit')
    await waitFor(() => expect(openLinks()).toHaveLength(2))
    const access = screen.getByLabelText('Acesso')
    expect(access).toHaveDisplayValue('Auditoria grátis — confira as condições')
    expect(within(access).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Todos',
      'Aberto',
      'Inscrição grátis',
      'Auditoria grátis — confira as condições',
    ])
  })

  it('o filtro de etapa separa tronco comum e ramos e mostra só a etapa escolhida', async () => {
    setup()
    renderApp('/cursos?etapa=s07-operating-systems')
    await waitFor(() => expect(openLinks()).toHaveLength(1))
    const stage = screen.getByLabelText('Etapa')
    expect(stage.querySelector('optgroup[label="Tronco comum"] option[value="s03-c-compilation"]')).not.toBeNull()
    expect(stage.querySelector('optgroup[label="Ramos"] option[value="b-frontend"]')).not.toBeNull()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Etapa 7 · Sistemas operacionais'])
  })

  it('agrupa por etapa com a etapa atual primeiro, marcada como "Sua etapa atual"', async () => {
    setup()
    renderApp('/cursos')
    await waitFor(() => expect(openLinks()).toHaveLength(4))
    const headings = screen.getAllByRole('heading', { level: 2 })
    expect(headings.map((h) => h.textContent)).toEqual([
      'Etapa 3 · C e compilação Sua etapa atual',
      'Etapa 1 · Ferramentas e execução',
      'Etapa 7 · Sistemas operacionais',
    ])
    // Um curso que cobre a etapa atual e outra fica no grupo da etapa atual.
    const current = screen.getByRole('region', { name: /C e compilação/ })
    expect(within(current).getByRole('link', { name: /Abrir curso: Introdução a C \(USP\)/ })).toBeInTheDocument()
    expect(within(current).getByText(/Etapas: 1, 3/)).toBeInTheDocument()
  })

  it('só a etapa atual fica aberta; as outras recolhem num resumo com a contagem', async () => {
    setup()
    renderApp('/cursos')
    const current = await screen.findByRole('region', { name: /C e compilação/ })
    expect(await within(current).findByRole('link', { name: /Abrir curso: CS50x/ })).toBeVisible()
    expect(current.querySelector('details:not([open])')).toBeNull()
    for (const [name, summary] of [
      [/Ferramentas e execução/, 'Etapa 1 · Ferramentas e execução — 1 curso'],
      [/Sistemas operacionais/, 'Etapa 7 · Sistemas operacionais — 1 curso'],
    ] as const) {
      const region = screen.getByRole('region', { name })
      const details = region.querySelector('details')
      expect(details).not.toBeNull()
      expect(details).not.toHaveAttribute('open')
      expect(details!.querySelector('summary')).toHaveTextContent(summary)
    }
  })

  // Regra: com o filtro de etapa, ou quando os filtros deixam até 2 grupos, todos abrem.
  it('com o filtro de etapa, o grupo visível abre', async () => {
    setup()
    renderApp('/cursos?etapa=s07-operating-systems')
    const region = await screen.findByRole('region', { name: /Sistemas operacionais/ })
    await waitFor(() => expect(region.querySelector('details')).toHaveAttribute('open'))
  })

  it('quando os filtros deixam poucos grupos, todos abrem', async () => {
    setup()
    renderApp('/cursos?idioma=pt-BR')
    await waitFor(() => expect(openLinks()).toHaveLength(2))
    const tools = screen.getByRole('region', { name: /Ferramentas e execução/ })
    expect(tools.querySelector('details')).toHaveAttribute('open')
  })

  it('nos ramos, o grupo usa o nome com maiúscula e sem o prefixo "Ramo:"', async () => {
    const branchCourse: Course = { ...ptOpen, id: 'fe-course', title: 'Frontend do zero', stages: ['b-frontend'], topics: [] }
    setup([course, branchCourse])
    renderApp('/cursos')
    const region = await screen.findByRole('region', { name: 'Fundamentos de frontend' })
    expect(region.querySelector('summary')).toHaveTextContent(/^Fundamentos de frontend\s*Ramo — 1 curso$/)
    // Sem o prefixo, a tag "Ramo" (como na Lista do roadmap) diz que é um ramo.
    expect(within(region).getByText('Ramo')).toHaveClass('tag')
    expect(screen.queryByText(/Ramo:/)).not.toBeInTheDocument()
  })

  it('o nome do link principal é único, mesmo com curso em duas etapas', async () => {
    setup()
    renderApp('/cursos')
    await waitFor(() => expect(openLinks()).toHaveLength(4))
    const names = openLinks().map((a) => a.getAttribute('aria-label'))
    expect(new Set(names).size).toBe(names.length)
    expect(screen.getByRole('link', { name: 'Abrir curso: CS50x: Introduction to Computer Science (abre em nova aba)' })).toHaveAttribute(
      'href',
      'https://cs50.harvard.edu/x/',
    )
  })

  it('o card mostra instituição, idioma, acesso, certificado, esforço, unidades e tópicos internos', async () => {
    setup()
    renderApp('/cursos')
    const card = await screen.findByRole('article', { name: 'CS50x: Introduction to Computer Science' })
    // Plataforma com nome legível, não o id do conteúdo ("edx").
    expect(within(card).getByText('Harvard · edX')).toBeInTheDocument()
    expect(within(card).getByText('Inglês')).toBeInTheDocument()
    expect(within(card).getByText('Aberto')).toBeInTheDocument()
    expect(within(card).getByText('Certificado pago')).toBeInTheDocument()
    expect(within(card).getByText(/11 semanas/)).toBeInTheDocument()
    expect(within(card).getByText(/C desde o primeiro dia/)).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: /Week 1: C/ })).toHaveAttribute('href', 'https://cs50.harvard.edu/x/weeks/1/')
    expect(within(card).getByText('Week 2: Arrays')).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: 'O pipeline de compilação' })).toHaveAttribute('href', '/topicos/compilation-pipeline')
    expect(within(card).getByText('Verificado em 1 de dez. de 2026')).toBeInTheDocument()
  })

  it('um curso audit mostra o caveat em destaque', async () => {
    setup()
    renderApp('/cursos')
    const card = await screen.findByRole('article', { name: 'Sistemas operacionais (MITx)' })
    expect(within(card).getByText('Auditoria grátis — confira as condições')).toBeInTheDocument()
    expect(within(card).getByText(/O acesso grátis pode não incluir as provas/)).toBeInTheDocument()
  })

  it('um curso pending mostra "Ainda não verificado" em texto', async () => {
    setup()
    renderApp('/cursos')
    const card = await screen.findByRole('article', { name: 'Introdução a C (USP)' })
    expect(within(card).getByText('Ainda não verificado')).toBeInTheDocument()
    expect(within(card).queryByText(/Verificado em/)).not.toBeInTheDocument()
  })

  it('sem resultado, um estado vazio que limpa os filtros', async () => {
    setup()
    const { user, router } = renderApp('/cursos?idioma=pt-BR&acesso=open')
    expect(await screen.findByText('Nenhum curso com esses filtros')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Limpar filtros' }))
    await waitFor(() => expect(router.state.location.search).toBe(''))
    await waitFor(() => expect(openLinks()).toHaveLength(4))
  })
})
