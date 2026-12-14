import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import type { Attempt, Evidence, TopicWorkspace } from '../../api/types'
import { course, emptyWorkspace, me, policies, roadmapMissingEn, topicPage } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

// O I18nProvider guarda o locale do perfil neste navegador; cada teste começa limpo.
afterEach(() => localStorage.clear())

// Interface em inglês; o conteúdo (títulos, objetivo, kit) continua vindo do backend como está.
function setup(overrides: Partial<TopicWorkspace> = {}, page = topicPage) {
  const workspace = { ...emptyWorkspace, ...overrides }
  server.use(...signedIn({ locale: 'en' }))
  server.use(
    http.get('/api/curriculum/topics/compilation-pipeline', () => HttpResponse.json(page)),
    http.get('/api/me/topics/compilation-pipeline', () => HttpResponse.json(workspace)),
    http.get('/api/curriculum/courses', () => HttpResponse.json([course])),
  )
}

const attempt: Attempt = {
  id: 'a1', topicId: 'compilation-pipeline', exerciseId: 'ex-pipeline-stages', prediction: '-c gera um .o',
  notes: 'Rodei gcc -c.', status: 'in_progress', startedAt: '', updatedAt: '',
}

const evidence: Evidence = {
  id: 'e1', userId: 'u-lia', authorName: 'Lia', topicId: 'compilation-pipeline', kind: 'repository',
  title: 'Etapas do pipeline', body: '', url: 'https://example.test/repo', visibility: 'private',
  createdAt: '2026-10-18T10:00:00Z', updatedAt: '2026-10-18T10:00:00Z',
}

describe('topic page in English', () => {
  it('lesson tabs, breadcrumb and reference sections are in English', async () => {
    const video = { ...topicPage.startResource!, id: 'v1', title: 'Aula', format: 'video' as const, url: 'https://www.youtube.com/watch?v=abc123XYZ_0' }
    const book = { ...topicPage.startResource!, id: 'b1', title: 'Livro', format: 'book' as const }
    setup({}, { ...topicPage, videos: [video], books: [book] })
    renderApp('/topicos/compilation-pipeline')
    const tabs = await screen.findByRole('navigation', { name: 'In this lesson' })
    expect(within(tabs).getAllByRole('link').map((l) => l.textContent)).toEqual(['Objective', 'Explanation', 'Kit', 'Start', 'Practice', 'Going further'])

    const trail = screen.getByRole('navigation', { name: 'You are here' })
    expect(within(trail).getByRole('link', { name: 'Stage 3: C e compilação' })).toHaveAttribute('href', '/roadmap')

    expect(screen.getByRole('region', { name: 'Objective' })).toHaveTextContent('Why it matters:')
    const start = screen.getByRole('region', { name: 'Start here' })
    expect(within(start).getByRole('button', { name: 'Mark as read' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Before you start' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Watch' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Explanation' })).toHaveTextContent('Compilar não é executar.')
    const practice = screen.getByRole('region', { name: 'Practice and check' })
    for (const summary of ['Exercise: Parar em cada etapa', 'Common misconceptions', 'Questions to explain', 'How do I know I am done']) {
      expect(within(practice).getByText(summary, { selector: 'summary' })).toBeInTheDocument()
    }
    const beyond = screen.getByRole('region', { name: 'Going further' })
    const summary = within(beyond).getByRole('heading', { level: 2, name: 'Going further' }).closest('summary')!
    await waitFor(() => expect(summary).toHaveTextContent('Going further — 2 deep dives, 1 book, and 1 course'))
    expect(within(beyond).getByRole('region', { name: 'Going deeper' })).toBeInTheDocument()
    expect(within(beyond).getByRole('region', { name: 'Reference books' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Prerequisites' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Projects that use this topic' })).toBeInTheDocument()

    const courses = await screen.findByRole('region', { name: 'Courses covering this topic' })
    expect(
      within(courses).getByRole('link', { name: 'Open course: CS50x: Introduction to Computer Science (opens in a new tab)' }),
    ).toBeInTheDocument()
    expect(within(courses).getByRole('link', { name: 'See all courses' })).toHaveAttribute('href', '/cursos')
  })

  it('the work column (exercise, evidence, self-assessment, AI help) is in English', async () => {
    setup()
    renderApp('/topicos/compilation-pipeline')
    const work = await screen.findByRole('complementary', { name: 'Your work on this topic' })
    const exercise = within(work).getByRole('region', { name: 'Exercise' })
    expect(within(exercise).getByLabelText('Your prediction')).toHaveAttribute('placeholder', 'I expect that… because…')
    expect(within(exercise).getByRole('button', { name: 'Start exercise' })).toBeInTheDocument()
    const ai = within(exercise).getByRole('region', { name: 'Ask an AI for help' })
    expect(ai).toHaveTextContent(/Available after you start the exercise/)

    const evidencePanel = within(work).getByRole('region', { name: 'Evidence' })
    expect(within(evidencePanel).getByText('No evidence yet')).toBeInTheDocument()
    const form = within(evidencePanel).getByRole('form', { name: 'Record evidence' })
    expect(within(form).getByLabelText('Title')).toBeInTheDocument()
    expect(within(form).getByRole('option', { name: 'Repository' })).toBeInTheDocument()
    expect(within(form).getByRole('button', { name: 'Save evidence' })).toBeInTheDocument()

    const self = await within(work).findByRole('form', { name: 'Self-assessment' })
    expect(within(self).getByRole('group', { name: 'How would you rate your understanding?' })).toBeInTheDocument()
    expect(within(self).getByRole('button', { name: 'Save self-assessment' })).toBeInTheDocument()
  })

  it('an active attempt and the AI prompt are in English', async () => {
    setup({ attempts: [attempt], evidence: [evidence] })
    const { user } = renderApp('/topicos/compilation-pipeline')
    const exercise = await screen.findByRole('region', { name: 'Attempt in progress' })
    expect(within(exercise).getByRole('button', { name: 'Save notes' })).toBeInTheDocument()
    expect(within(exercise).getByRole('button', { name: 'Finish attempt' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Request review' })).toBeInTheDocument()
    expect(screen.getByText('Private')).toBeInTheDocument()

    const helper = within(exercise).getByRole('region', { name: 'Ask an AI for help' })
    await user.click(within(helper).getByRole('radio', { name: /Explain an error/ }))
    const prompt = within(helper).getByLabelText('Prompt to copy').textContent ?? ''
    expect(prompt).toContain("I'm studying computer science")
    expect(prompt).toContain('## Context')
    expect(prompt).toContain('- Topic: O pipeline de compilação (stage 3: C e compilação)')
    expect(prompt).toContain('Reply in English')
    expect(prompt).not.toContain('português')
    expect(within(helper).getByRole('button', { name: 'Copy prompt' })).toBeInTheDocument()
    expect(within(helper).getByRole('form', { name: 'Record AI use' })).toBeInTheDocument()
    expect(within(helper).getByRole('checkbox', { name: 'I ran or tested it and the result checks out' })).toBeInTheDocument()
  })
})

// F5: conteúdo no idioma escolhido, com selo honesto e lang="pt-BR" no que caiu no fallback.
describe('topic content language (?lang=)', () => {
  const missing = { lang: 'en' as const, status: 'missing' as const }

  function serve(page: (lang: string | null) => typeof topicPage, seen: string[] = []) {
    server.use(
      http.get('/api/curriculum/topics/compilation-pipeline', ({ request }) => {
        const lang = new URL(request.url).searchParams.get('lang')
        seen.push(lang ?? '(none)')
        return HttpResponse.json(page(lang))
      }),
      http.get('/api/me/topics/compilation-pipeline', () => HttpResponse.json(emptyWorkspace)),
      http.get('/api/curriculum/courses', () => HttpResponse.json([])),
    )
    return seen
  }

  it('a missing topic shows "Translation pending" and its body is marked lang="pt-BR"', async () => {
    server.use(...signedIn({ locale: 'en' }))
    // Os recursos de um tópico sem tradução também estão sem: o aviso da página basta, sem selo por recurso.
    const seen = serve(() => ({
      ...topicPage,
      topic: { ...topicPage.topic, translation: missing },
      startResource: { ...topicPage.startResource!, translation: missing },
    }))
    renderApp('/topicos/compilation-pipeline')
    const title = await screen.findByRole('heading', { level: 1, name: 'O pipeline de compilação' })
    expect(seen).toEqual(['en'])
    expect(title).toHaveAttribute('lang', 'pt-BR')
    expect(screen.getByText('Translation pending: this page is still in Portuguese')).toBeInTheDocument()
    expect(screen.queryByText('Translation pending')).not.toBeInTheDocument()
    expect(screen.getByText('Separar e observar cada etapa.')).toHaveAttribute('lang', 'pt-BR')
    const kit = screen.getByRole('region', { name: /Starter kit/ })
    expect(within(kit).getByText('Compilar e linkar com avisos ligados.').closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
    expect(screen.getByText('Link-time optimization (LTO)').closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
    // A interface em volta continua em inglês, sem lang="pt-BR".
    expect(screen.getByRole('navigation', { name: 'In this lesson' }).closest('[lang="pt-BR"]')).toBeNull()
  })

  it('a draft shows "Unreviewed draft" and only the fallback fields are lang="pt-BR"', async () => {
    server.use(...signedIn({ locale: 'en' }))
    serve(() => ({
      ...topicPage,
      topic: {
        ...topicPage.topic,
        title: 'The compilation pipeline',
        objective: 'Separate and observe each stage.',
        translation: { lang: 'en', status: 'draft', fallback: ['explanation', 'kit[1].use'] },
      },
    }))
    renderApp('/topicos/compilation-pipeline')
    const title = await screen.findByRole('heading', { level: 1, name: 'The compilation pipeline' })
    expect(title).not.toHaveAttribute('lang')
    // Linha discreta abaixo do título (fora da linha do h1), sem o tom de "Com evidência".
    const note = screen.getByText('Draft translation, not reviewed')
    expect(note.closest('.topic-heading')).toBeNull()
    expect(note.closest('.tag-warning')).toBeNull()
    expect(title.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByText('Unreviewed draft')).not.toBeInTheDocument()
    expect(screen.queryByText(/Translation pending/)).not.toBeInTheDocument()
    expect(screen.getByText('Separate and observe each stage.')).not.toHaveAttribute('lang')
    expect(screen.getByText('Compilar não é executar.').closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
    expect(screen.getByText('Executar e ver o exit code.').closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
    expect(screen.getByText('Compilar e linkar com avisos ligados.').closest('[lang]')).toHaveAttribute('lang', 'en')
  })

  it('a reviewed or source topic shows no badge', async () => {
    server.use(...signedIn({ locale: 'en' }))
    serve(() => ({ ...topicPage, topic: { ...topicPage.topic, translation: { lang: 'en', status: 'reviewed' } } }))
    renderApp('/topicos/compilation-pipeline')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByText('Draft translation, not reviewed')).not.toBeInTheDocument()
    expect(screen.queryByText(/Translation pending/)).not.toBeInTheDocument()
  })

  it('switching the language refetches with lang=en and keeps each language in its own cache entry', async () => {
    server.use(...signedIn())
    // Perfil com estado: o PATCH grava o locale e as próximas leituras de /api/auth/me o devolvem.
    let profile = { ...me }
    server.use(
      http.get('/api/auth/me', () => HttpResponse.json(profile)),
      http.patch('/api/auth/me', async ({ request }) => {
        profile = { ...profile, ...((await request.json()) as object) }
        return HttpResponse.json(profile)
      }),
    )
    const seen = serve((lang) =>
      lang === 'en'
        ? { ...topicPage, topic: { ...topicPage.topic, title: 'The compilation pipeline', translation: { lang: 'en', status: 'draft' } } }
        : { ...topicPage, topic: { ...topicPage.topic, translation: { lang: 'pt-BR', status: 'source' } } },
    )
    const { user, queryClient } = renderApp('/topicos/compilation-pipeline')
    await screen.findByRole('heading', { level: 1, name: 'O pipeline de compilação' })
    expect(seen).toEqual(['pt-BR'])
    expect(screen.queryByText('Tradução em rascunho, sem revisão')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Idioma: Português' }))
    await user.click(screen.getByRole('button', { name: 'English' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'The compilation pipeline' })).toBeInTheDocument()
    expect(seen).toContain('en')
    expect(screen.getByText('Draft translation, not reviewed')).toBeInTheDocument()
    // staleTime: Infinity: sem o lang na chave, o cache devolveria o idioma errado.
    const pt = queryClient.getQueryData<typeof topicPage>(['curriculum', 'topic', 'compilation-pipeline', 'pt-BR'])
    const en = queryClient.getQueryData<typeof topicPage>(['curriculum', 'topic', 'compilation-pipeline', 'en'])
    expect(pt?.topic.title).toBe('O pipeline de compilação')
    expect(en?.topic.title).toBe('The compilation pipeline')
  })
})

describe('self-assessment levels are UI vocabulary', () => {
  it('levels come from the catalog by number; one missing from the catalog keeps the policy text, marked pt-BR', async () => {
    setup({ selfAssessments: [{ id: 's1', topicId: 'compilation-pipeline', level: 2, createdAt: '2026-10-12T10:00:00Z' }] })
    server.use(
      http.get('/api/curriculum/policies', () =>
        HttpResponse.json({ ...policies, selfAssessmentLevels: [...policies.selfAssessmentLevels, { level: 9, title: 'Nível extra', description: 'Só no teste.' }] }),
      ),
    )
    renderApp('/topicos/compilation-pipeline')
    const self = await screen.findByRole('form', { name: 'Self-assessment' })
    expect(within(self).getByText(/^Latest: Explain on/)).toBeInTheDocument()
    expect(within(self).getByRole('radio', { name: /^0 — Not started yet · I haven't come across this topic yet\.$/ })).toBeInTheDocument()
    expect(within(self).getByRole('radio', { name: /^2 — Explain · / })).toBeInTheDocument()
    const extra = within(self).getByRole('radio', { name: /^9 — Nível extra/ })
    expect(extra.closest('label')!.querySelector('[lang="pt-BR"]')).toHaveTextContent('Nível extra · Só no teste.')
  })
})

describe('missing prerequisites use the roadmap title and its language', () => {
  it('a prerequisite whose title fell back to pt-BR is marked lang="pt-BR"', async () => {
    setup()
    server.use(http.get('/api/curriculum', () => HttpResponse.json(roadmapMissingEn)))
    renderApp('/topicos/compilation-pipeline')
    const before = await screen.findByRole('region', { name: 'Before you start' })
    const link = await within(before).findByRole('link', { name: 'Terminal e shell' })
    await waitFor(() => expect(link).toHaveAttribute('lang', 'pt-BR'))
  })
})
