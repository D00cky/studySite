import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { GroupProjectDetail, Project } from '../../api/types'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const project: Project = {
  id: 'c-task-cli', title: 'CLI de tarefas em C', status: 'authored', cumulative: false, track: 'lab',
  topics: ['compilation-pipeline'], question: 'Como um programa recebe argumentos e comunica falhas?',
  prerequisites: ['terminal-shell'], minimalVersion: '`tasks add`, `tasks list` e `tasks done`.',
  extensions: ['Escrita atômica.'], constraints: ['Sem bibliotecas além da libc.'],
  milestones: [
    { id: 'm1-args', title: 'Argumentos e exit codes', description: 'Interpretar `argv`.', minutes: 25 },
    { id: 'm2-add-list', title: 'Adicionar e listar', minutes: 50 },
  ],
  edgeCases: ['Texto vazio.'], failureExperiments: ['Remover permissão de escrita.'], tools: ['gcc', 'strace'],
  acceptanceCriteria: ['Os dados persistem.'], evidence: ['Link do repositório.'], reviewQuestions: ['Por que stderr?'],
  practice: {
    guidance: 'Redigite o programa de referência à mão antes do marco 1.',
    references: [{ title: 'Write a Shell in C', author: 'Stephen Brennan', url: 'https://brennan.io/2015/01/16/write-a-shell-in-c/', language: 'C', license: 'MIT' }],
  },
}

const summaries = [
  { id: 'c-task-cli', title: 'CLI de tarefas em C', status: 'authored', cumulative: false, track: 'lab', question: project.question, topics: ['compilation-pipeline'], milestoneCount: 6, minutes: 250 },
  { id: 'task-platform', title: 'Projeto cumulativo: plataforma', status: 'planned', cumulative: true, track: 'lab', question: 'Como evolui?', topics: [], milestoneCount: 0, minutes: 0 },
  { id: 'build-a-compiler', title: 'Construa um compilador', status: 'authored', cumulative: false, track: 'build', question: 'Como `x + 1` vira bytecode?', topics: [], milestoneCount: 10, minutes: 500 },
]

const groupProject: GroupProjectDetail = {
  groupProject: { id: 'gp1', groupId: 'g1', projectId: 'c-task-cli', startedBy: 'u-gabriel', createdAt: '' },
  project,
  milestones: [{ milestoneId: 'm1-args', status: 'done', updatedBy: 'u-gabriel', updatedByName: 'Gabriel', updatedAt: '' }],
  contributions: [
    { id: 'e9', userId: 'u-gabriel', authorName: 'Gabriel', groupId: 'g1', projectId: 'c-task-cli', milestoneId: 'm1-args', kind: 'repository', title: 'Parser de argv', body: '', url: 'https://example.test/pr/1', visibility: 'group', createdAt: '', updatedAt: '' },
  ],
}

/** Página de um projeto: o catálogo e os projetos já começados no grupo g1 (nenhum, por padrão). */
function projectPage(started: GroupProjectDetail[] = [], p: Project = project) {
  server.use(
    http.get(`/api/curriculum/projects/${p.id}`, () => HttpResponse.json(p)),
    http.get('/api/groups/g1/projects', () => HttpResponse.json(started)),
  )
}

describe('projetos', () => {
  it('separa "construa o seu", laboratórios e o cumulativo, com o esforço de cada card', async () => {
    server.use(...signedIn())
    server.use(http.get('/api/curriculum/projects', () => HttpResponse.json(summaries)))
    renderApp('/projetos')
    const build = await screen.findByRole('region', { name: 'Construa o seu' })
    expect(within(build).getByRole('link', { name: 'Construa um compilador' })).toHaveAttribute('href', '/projetos/build-a-compiler')
    expect(within(build).queryByRole('link', { name: 'CLI de tarefas em C' })).not.toBeInTheDocument()
    expect(within(build).getByText('x + 1', { selector: 'code' })).toBeInTheDocument()

    const labs = screen.getByRole('region', { name: 'Laboratórios por etapa' })
    const cli = within(labs).getByRole('link', { name: 'CLI de tarefas em C' }).closest('article')!
    expect(within(cli).getByText('6 marcos · ~4h10')).toBeInTheDocument()
    expect(within(cli).getByText('O pipeline de compilação')).toBeInTheDocument()

    const cumulative = screen.getByRole('region', { name: 'Projeto cumulativo' })
    expect(within(cumulative).getByRole('link', { name: 'Projeto cumulativo: plataforma' })).toBeInTheDocument()
  })

  it('lista projetos sinalizando o cumulativo e os planejados', async () => {
    server.use(...signedIn())
    server.use(http.get('/api/curriculum/projects', () => HttpResponse.json(summaries)))
    renderApp('/projetos')
    const platform = (await screen.findByRole('link', { name: 'Projeto cumulativo: plataforma' })).closest('article')!
    expect(within(platform).getByText('Cumulativo')).toBeInTheDocument()
    expect(within(platform).getByText('Detalhes planejados')).toBeInTheDocument()
  })

  it('mostra a pergunta, a versão mínima e os marcos do projeto', async () => {
    server.use(...signedIn())
    projectPage()
    renderApp('/projetos/c-task-cli')
    expect(await screen.findByRole('heading', { level: 1, name: 'CLI de tarefas em C' })).toBeInTheDocument()
    expect(screen.getByText(project.question)).toBeInTheDocument()
    expect(screen.getByText('tasks add', { selector: 'code' })).toBeInTheDocument()
    const milestones = screen.getByRole('region', { name: 'Marcos' })
    expect(within(milestones).getByText('Argumentos e exit codes')).toBeInTheDocument()
    expect(within(milestones).getByText(/25 min/)).toBeInTheDocument()
    expect(within(milestones).getByText('argv', { selector: 'code' })).toBeInTheDocument()
    expect(screen.getByText('Experimentos de falha', { selector: 'summary' })).toBeInTheDocument()
  })
})

describe('projeto — prática antes de construir', () => {
  it('mostra a referência para redigitar e os passos do método', async () => {
    server.use(...signedIn())
    projectPage()
    renderApp('/projetos/c-task-cli')
    const region = await screen.findByRole('region', { name: 'Prática antes de construir' })
    expect(within(region).getByText(/Redigite o programa de referência/)).toBeInTheDocument()
    const ref = within(region).getByRole('link', { name: /Write a Shell in C/ })
    expect(ref).toHaveAttribute('href', 'https://brennan.io/2015/01/16/write-a-shell-in-c/')
    expect(within(region).getByText(/MIT/)).toBeInTheDocument()
    expect(await within(region).findByText('Redigitar à mão')).toBeInTheDocument()
    expect(within(region).getByRole('link', { name: /método completo/i })).toHaveAttribute('href', '/como-estudamos#pratica')
  })
})

describe('projeto do grupo', () => {
  function setup() {
    server.use(...signedIn())
    server.use(http.get('/api/group-projects/gp1', () => HttpResponse.json(groupProject)))
  }

  it('mostra marcos compartilhados e contribuições individuais, sem conceder proficiência', async () => {
    setup()
    renderApp('/projetos-do-grupo/gp1')
    expect(await screen.findByRole('heading', { level: 1, name: 'CLI de tarefas em C' })).toBeInTheDocument()
    expect(screen.getByText(/não marca ninguém como proficiente/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Status de Argumentos e exit codes')).toHaveValue('done')
    expect(screen.getByLabelText('Status de Adicionar e listar')).toHaveValue('todo')
    const contributions = screen.getByRole('region', { name: 'Contribuições' })
    expect(within(contributions).getByText('Parser de argv')).toBeInTheDocument()
    expect(within(contributions).getByText(/Gabriel/)).toBeInTheDocument()
  })

  it('atualiza o status de um marco', async () => {
    let body: unknown
    setup()
    server.use(
      http.put('/api/group-projects/gp1/milestones/m2-add-list', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(groupProject)
      }),
    )
    const { user } = renderApp('/projetos-do-grupo/gp1')
    await user.selectOptions(await screen.findByLabelText('Status de Adicionar e listar'), 'in_progress')
    expect(body).toEqual({ status: 'in_progress' })
  })

  it('registra uma contribuição individual ligada ao marco', async () => {
    let body: unknown
    setup()
    server.use(
      http.post('/api/evidence', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ id: 'e10' }, { status: 201 })
      }),
    )
    const { user } = renderApp('/projetos-do-grupo/gp1')
    const form = await screen.findByRole('form', { name: 'Registrar minha contribuição' })
    await user.selectOptions(within(form).getByLabelText('Marco'), 'm2-add-list')
    await user.type(within(form).getByLabelText('Título'), 'Listagem com ids')
    await user.selectOptions(within(form).getByLabelText('Tipo'), 'repository')
    await user.type(within(form).getByLabelText('Link'), 'https://example.test/pr/2')
    await user.type(within(form).getByLabelText(/O que você fez/), 'Implementei list')
    await user.click(within(form).getByRole('button', { name: 'Registrar contribuição' }))
    expect(body).toEqual({
      projectId: 'c-task-cli', milestoneId: 'm2-add-list', groupId: 'g1', visibility: 'group',
      kind: 'repository', title: 'Listagem com ids', url: 'https://example.test/pr/2', body: 'Implementei list',
    })
  })
})

const withM0: Project = {
  ...project,
  milestones: [
    { id: 'm0-redigitar', title: 'Redigitar a referência', description: 'Redigitar à mão o `argv` do Beej.', minutes: 60 },
    ...project.milestones,
  ],
}

describe('projeto — por onde começar', () => {
  it('com grupo, "Começar no time" cria o projeto do grupo e abre a página dele', async () => {
    let body: unknown
    server.use(...signedIn())
    projectPage([], withM0)
    server.use(
      http.post('/api/groups/g1/projects', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(groupProject, { status: 201 })
      }),
      http.get('/api/group-projects/gp1', () => HttpResponse.json(groupProject)),
    )
    const { user, router } = renderApp('/projetos/c-task-cli')
    const start = await screen.findByRole('region', { name: 'Por onde começar' })
    expect(within(start).queryByRole('button', { name: 'Começar pelo marco 0: Redigitar a referência' })).not.toBeInTheDocument()
    await user.click(await within(start).findByRole('button', { name: 'Começar no time' }))
    expect(body).toEqual({ projectId: 'c-task-cli' })
    await waitFor(() => expect(router.state.location.pathname).toBe('/projetos-do-grupo/gp1'))
  })

  it('com o projeto já começado no grupo, leva ao projeto do grupo em vez de criar outro', async () => {
    server.use(...signedIn())
    projectPage([groupProject], withM0)
    renderApp('/projetos/c-task-cli')
    const start = await screen.findByRole('region', { name: 'Por onde começar' })
    expect(await within(start).findByRole('link', { name: 'Abrir no time' })).toHaveAttribute('href', '/projetos-do-grupo/gp1')
    expect(within(start).queryByRole('button', { name: 'Começar no time' })).not.toBeInTheDocument()
  })

  it('sem grupo, "Começar pelo marco 0: {título}" abre o primeiro marco e registra evidência ligada a ele', async () => {
    let body: unknown
    server.use(...signedIn({ groups: [] }))
    server.use(
      http.get('/api/curriculum/projects/c-task-cli', () => HttpResponse.json(withM0)),
      http.post('/api/evidence', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ id: 'e11' }, { status: 201 })
      }),
    )
    const { user } = renderApp('/projetos/c-task-cli')
    const start = await screen.findByRole('region', { name: 'Por onde começar' })
    expect(within(start).queryByRole('button', { name: 'Começar no time' })).not.toBeInTheDocument()
    expect(within(start).getByRole('link', { name: /entre num grupo para acompanhar os marcos/i })).toHaveAttribute('href', '/time')
    // Sem id técnico na tela: o marco aparece pelo número e pelo título.
    expect(within(start).queryByText(/m0-redigitar/)).not.toBeInTheDocument()
    await user.click(within(start).getByRole('button', { name: 'Começar pelo marco 0: Redigitar a referência' }))

    const form = await screen.findByRole('form', { name: 'Registrar evidência: Redigitar a referência' })
    expect(within(form).getByText('argv', { selector: 'code' })).toBeInTheDocument()
    expect(within(form).getByLabelText('Título')).toHaveFocus()
    await user.type(within(form).getByLabelText('Título'), 'Redigitei o argv')
    await user.type(within(form).getByLabelText(/O que você fez/), 'Commits por bloco')
    await user.click(within(form).getByRole('button', { name: 'Registrar evidência' }))
    expect(body).toEqual({
      projectId: 'c-task-cli', milestoneId: 'm0-redigitar', kind: 'text', visibility: 'private',
      title: 'Redigitei o argv', body: 'Commits por bloco',
    })
    expect(await within(form).findByText(/Evidência registrada/)).toBeInTheDocument()
  })
})

describe('projeto — rótulos sem jargão', () => {
  it('a aba da prática diz "Prática", sem nome de arquivo', async () => {
    server.use(...signedIn())
    projectPage()
    renderApp('/projetos/c-task-cli')
    await screen.findByRole('region', { name: 'Prática antes de construir' })
    expect(screen.getByText('Prática', { selector: '.terminal-title' })).toBeInTheDocument()
    expect(screen.queryByText(/\.(md|sh)$/)).not.toBeInTheDocument()
  })
})

describe('projeto — marcos com blocos de markdown', () => {
  // Labs de Blue/Red Team trazem arquivos e logs como blocos de código dentro do marco.
  const withCode: Project = {
    ...project,
    milestones: [
      {
        id: 'm1-ler-log',
        title: 'Ler o log',
        description: 'Leia o parser:\n\n```python\nfor line in open("auth.log"):\n    print(line)\n```\n\n- conte as falhas\n- anote os IPs',
        minutes: 30,
      },
    ],
  }

  it('renderiza o bloco de código do marco como <pre><code>, sem crases à vista', async () => {
    server.use(...signedIn({ groups: [] }))
    server.use(http.get('/api/curriculum/projects/c-task-cli', () => HttpResponse.json(withCode)))
    const { user } = renderApp('/projetos/c-task-cli')
    const milestones = await screen.findByRole('region', { name: 'Marcos' })
    expect(milestones.querySelector('pre code')?.textContent).toContain('open("auth.log")')
    // Log largo rola na horizontal: o bloco é região com nome, alcançável pelo teclado.
    expect(within(milestones).getByRole('region', { name: 'Código do marco: Ler o log' })).toHaveAttribute('tabindex', '0')
    expect(within(milestones).queryByText(/```python/)).not.toBeInTheDocument()
    expect(within(milestones).getByText('conte as falhas')).toBeInTheDocument()

    // O formulário do marco mostra a mesma descrição em bloco.
    const start = screen.getByRole('region', { name: 'Por onde começar' })
    await user.click(within(start).getByRole('button', { name: 'Começar pelo marco 0: Ler o log' }))
    const form = await screen.findByRole('form', { name: 'Registrar evidência: Ler o log' })
    expect(form.querySelector('pre code')?.textContent).toContain('open("auth.log")')
    expect(within(form).queryByText(/```python/)).not.toBeInTheDocument()
  })
})
