import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { GroupProjectDetail, Project } from '../../api/types'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const project: Project = {
  id: 'c-task-cli', title: 'CLI de tarefas em C', status: 'authored', cumulative: false, track: 'lab',
  topics: ['compilation-pipeline'], question: 'Como um programa recebe argumentos?',
  prerequisites: ['terminal-shell'], minimalVersion: '`tasks add`.',
  extensions: ['Escrita atômica.'], constraints: ['Sem bibliotecas.'],
  milestones: [
    { id: 'm0-redigitar', title: 'Redigitar a referência', minutes: 25 },
    { id: 'm1-args', title: 'Argumentos e exit codes', minutes: 25 },
  ],
  edgeCases: ['Texto vazio.'], failureExperiments: ['Sem permissão.'], tools: ['gcc'],
  acceptanceCriteria: ['Persiste.'], evidence: ['Repositório.'], reviewQuestions: ['Por que stderr?'],
  practice: { guidance: 'Redigite.', references: [{ title: 'Write a Shell in C', author: 'Stephen Brennan', url: 'https://brennan.io/x', license: 'MIT' }] },
}

const summaries = [
  { id: 'c-task-cli', title: 'CLI de tarefas em C', status: 'authored', cumulative: false, track: 'lab', question: 'Q?', topics: [], milestoneCount: 6, minutes: 250 },
  { id: 'task-platform', title: 'Plataforma', status: 'planned', cumulative: true, track: 'lab', question: 'Q?', topics: [], milestoneCount: 1, minutes: 30 },
  { id: 'build-a-compiler', title: 'Construa um compilador', status: 'authored', cumulative: false, track: 'build', question: 'Q?', topics: [], milestoneCount: 10, minutes: 500 },
]

const groupProject: GroupProjectDetail = {
  groupProject: { id: 'gp1', groupId: 'g1', projectId: 'c-task-cli', startedBy: 'u-gabriel', createdAt: '' },
  project,
  milestones: [{ milestoneId: 'm1-args', status: 'done', updatedBy: 'u-gabriel', updatedByName: 'Gabriel', updatedAt: '' }],
  contributions: [],
}

describe('projects in English', () => {
  it('the list groups and card footers are in English', async () => {
    server.use(...signedIn({ locale: 'en' }))
    server.use(http.get('/api/curriculum/projects', () => HttpResponse.json(summaries)))
    renderApp('/projetos')
    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Build your own' })).toBeInTheDocument()
    const labs = screen.getByRole('region', { name: 'Labs by stage' })
    expect(within(labs).getByText('6 milestones · ~4h 10m')).toBeInTheDocument()
    const cumulative = screen.getByRole('region', { name: 'Cumulative project' })
    expect(within(cumulative).getByText('1 milestone · ~30 min')).toBeInTheDocument()
    expect(within(cumulative).getByText('Details planned')).toBeInTheDocument()
  })

  it('the project page sections and the solo start are in English', async () => {
    server.use(...signedIn({ locale: 'en', groups: [] }))
    server.use(http.get('/api/curriculum/projects/c-task-cli', () => HttpResponse.json(project)))
    const { user } = renderApp('/projetos/c-task-cli')
    const start = await screen.findByRole('region', { name: 'Where to start' })
    expect(screen.getByRole('heading', { name: 'Minimal version' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Practice before building' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Milestones' })).toBeInTheDocument()
    expect(screen.getByText('Edge cases', { selector: 'summary' })).toBeInTheDocument()
    expect(within(start).getByRole('link', { name: /join a group to track milestones/i })).toHaveAttribute('href', '/time')
    await user.click(within(start).getByRole('button', { name: 'Start with milestone 0: Redigitar a referência' }))
    const form = await screen.findByRole('form', { name: 'Record evidence: Redigitar a referência' })
    expect(within(form).getByRole('button', { name: 'Record evidence' })).toBeInTheDocument()
  })

  it('the group project page is in English', async () => {
    server.use(...signedIn({ locale: 'en' }))
    server.use(http.get('/api/group-projects/gp1', () => HttpResponse.json(groupProject)))
    renderApp('/projetos-do-grupo/gp1')
    const milestones = await screen.findByRole('region', { name: 'Milestones' })
    expect(within(milestones).getByLabelText('Status of Argumentos e exit codes')).toHaveDisplayValue('Done')
    expect(screen.getByText('No contributions recorded yet')).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'Record my contribution' })).toBeInTheDocument()
  })
})

describe('project content in the chosen language', () => {
  it('a missing project page shows "Translation pending" with its text marked pt-BR', async () => {
    let lang: string | null = null
    server.use(...signedIn({ locale: 'en', groups: [] }))
    server.use(
      http.get('/api/curriculum/projects/c-task-cli', ({ request }) => {
        lang = new URL(request.url).searchParams.get('lang')
        return HttpResponse.json({ ...project, translation: { lang: 'en', status: 'missing' } })
      }),
    )
    renderApp('/projetos/c-task-cli')
    const title = await screen.findByRole('heading', { level: 1, name: 'CLI de tarefas em C' })
    expect(lang).toBe('en')
    expect(title).toHaveAttribute('lang', 'pt-BR')
    expect(screen.getByText('Translation pending: this page is still in Portuguese')).toBeInTheDocument()
    expect(screen.getByText('Como um programa recebe argumentos?')).toHaveAttribute('lang', 'pt-BR')
    const milestones = screen.getByRole('region', { name: 'Milestones' })
    expect(within(milestones).getByText('Argumentos e exit codes')).toHaveAttribute('lang', 'pt-BR')
  })

  it('a draft project with a fallback milestone marks only that milestone pt-BR', async () => {
    server.use(...signedIn({ locale: 'en', groups: [] }))
    server.use(
      http.get('/api/curriculum/projects/c-task-cli', () =>
        HttpResponse.json({
          ...project,
          title: 'Task CLI in C',
          milestones: [{ id: 'm0-redigitar', title: 'Retype the reference', minutes: 25 }, project.milestones[1]],
          translation: { lang: 'en', status: 'draft', fallback: ['milestones[m1-args].title'] },
        }),
      ),
    )
    renderApp('/projetos/c-task-cli')
    expect(await screen.findByRole('heading', { level: 1, name: 'Task CLI in C' })).not.toHaveAttribute('lang')
    expect(screen.getByText('Draft translation, not reviewed')).toBeInTheDocument()
    const milestones = screen.getByRole('region', { name: 'Milestones' })
    expect(within(milestones).getByText('Argumentos e exit codes')).toHaveAttribute('lang', 'pt-BR')
    expect(within(milestones).getByText('Retype the reference')).not.toHaveAttribute('lang')
  })

  it('project cards carry the badge', async () => {
    server.use(...signedIn({ locale: 'en' }))
    server.use(
      http.get('/api/curriculum/projects', () =>
        HttpResponse.json([{ ...summaries[0], translation: { lang: 'en', status: 'missing' } }]),
      ),
    )
    renderApp('/projetos')
    const link = await screen.findByRole('link', { name: 'CLI de tarefas em C' })
    expect(link).toHaveAttribute('lang', 'pt-BR')
    expect(screen.getByText('Translation pending')).toBeInTheDocument()
  })
})

describe('translation badges grouped on the project list', () => {
  it('a group where every project is missing gets one notice instead of a badge per card', async () => {
    server.use(...signedIn({ locale: 'en' }))
    const missing = { lang: 'en', status: 'missing' }
    server.use(
      http.get('/api/curriculum/projects', () =>
        HttpResponse.json([
          { ...summaries[0], translation: missing },
          { ...summaries[0], id: 'c-shell', title: 'Shell em C', translation: missing },
          { ...summaries[2], translation: { lang: 'en', status: 'draft' } },
        ]),
      ),
    )
    renderApp('/projetos')
    await screen.findByRole('link', { name: 'CLI de tarefas em C' })
    const labs = screen.getByRole('region', { name: /lab/i })
    expect(within(labs).getByText('Descriptions in this section are still in Portuguese (translation pending)')).toBeInTheDocument()
    expect(within(labs).queryByText('Translation pending')).not.toBeInTheDocument()
    // Um projeto só no grupo: o selo dele continua no card.
    expect(screen.getByText('Unreviewed draft')).toBeInTheDocument()
  })
})
