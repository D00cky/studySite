import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { Course } from '../../api/types'
import { continueView, course, roadmapMissingEn } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const pending: Course = {
  ...course,
  id: 'usp-c',
  title: 'Introdução a C (USP)',
  url: 'https://example.test/c',
  language: 'pt-BR',
  access: 'audit',
  stages: ['s03-c-compilation', 's01-tools'],
  topics: ['compilation-pipeline'],
  units: [],
  caveat: 'Gratuidade não confirmada.',
  verification: { status: 'pending' },
}

function setup(list: Course[] = [course, pending]) {
  server.use(...signedIn({ locale: 'en' }))
  server.use(
    http.get('/api/me/study-sessions', () => HttpResponse.json([])),
    http.get('/api/curriculum/courses', () => HttpResponse.json(list)),
    http.get('/api/me/continue', () =>
      HttpResponse.json({
        ...continueView,
        suggestedTopic: { topicId: 'compilation-pipeline', title: 'O pipeline de compilação', reason: 'Próximo.' },
      }),
    ),
  )
}

describe('courses in English', () => {
  it('title, filters, groups and cards are in English', async () => {
    setup()
    renderApp('/cursos')
    expect(await screen.findByRole('heading', { level: 1, name: 'Courses' })).toBeInTheDocument()
    const filters = screen.getByRole('form', { name: 'Filter courses' })
    expect(within(filters).getByLabelText('Stage')).toBeInTheDocument()
    expect(within(filters).getByLabelText('Access')).toBeInTheDocument()
    expect(await screen.findByText('2 courses', { selector: '.courses-count' })).toBeInTheDocument()

    const current = screen.getByRole('region', { name: /Stage 3 · C e compilação/ })
    expect(within(current).getByText('Your current stage')).toBeInTheDocument()
    expect(
      within(current).getByRole('link', { name: 'Open course: Introdução a C (USP) (opens in a new tab)' }),
    ).toBeInTheDocument()
    expect(within(current).getAllByText('Not verified yet').length).toBeGreaterThan(0)
    expect(within(current).getAllByText(/Heads up:/).length).toBeGreaterThan(0)
    expect(within(current).getAllByText(/Stages: 1, 3/).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: 'See the resource library too' })).toHaveAttribute('href', '/recursos')
  })

  it('with no result, the empty state is in English', async () => {
    setup([])
    renderApp('/cursos')
    expect(await screen.findByText('No courses match these filters')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Clear filters' })).toBeInTheDocument()
  })
})

describe('course text in the chosen language', () => {
  it('asks with lang=en; a missing course marks its "why" pt-BR and shows "Translation pending"', async () => {
    let lang: string | null = null
    setup()
    server.use(
      http.get('/api/curriculum/courses', ({ request }) => {
        lang = new URL(request.url).searchParams.get('lang')
        return HttpResponse.json([{ ...pending, why: 'Curso da USP em português.', translation: { lang: 'en', status: 'missing' } }])
      }),
    )
    renderApp('/cursos')
    const why = await screen.findByText('Curso da USP em português.')
    expect(lang).toBe('en')
    expect(why.closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
    expect(screen.getByText('Translation pending')).toBeInTheDocument()
    expect(screen.getByText('Gratuidade não confirmada.').closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
  })
})

describe('translation badges grouped on the course list', () => {
  it('a stage group where every course is missing gets one notice, not a badge per card', async () => {
    const missing = { lang: 'en' as const, status: 'missing' as const }
    setup([
      { ...pending, translation: missing },
      { ...pending, id: 'usp-c2', title: 'C avançado (USP)', translation: missing },
    ])
    renderApp('/cursos')
    const current = await screen.findByRole('region', { name: /Stage 3 · C e compilação/ })
    expect(within(current).getByText('Descriptions in this section are still in Portuguese (translation pending)')).toBeInTheDocument()
    expect(within(current).queryByText('Translation pending')).not.toBeInTheDocument()
  })
})

describe('course cards in English — topic chips', () => {
  it('a topic chip whose title fell back to pt-BR is marked lang="pt-BR"', async () => {
    setup()
    server.use(http.get('/api/curriculum', () => HttpResponse.json(roadmapMissingEn)))
    renderApp('/cursos')
    const current = await screen.findByRole('region', { name: /Stage 3 · C e compilação/ })
    const chip = within(current).getAllByRole('link', { name: 'O pipeline de compilação' })[0]!
    expect(chip.closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
  })

  it('the current stage heading has a space before its tag', async () => {
    setup()
    renderApp('/cursos')
    const heading = await screen.findByRole('heading', { level: 2, name: /Stage 3 · C e compilação/ })
    expect(heading.textContent).toBe('Stage 3 · C e compilação Your current stage')
  })
})
