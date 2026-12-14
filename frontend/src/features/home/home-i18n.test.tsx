import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { ContinueView } from '../../api/types'
import { continueView, policies, roadmapMissingEn } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const at = '2026-10-17T10:00:00Z'
const withContinue = (view: Partial<ContinueView>) => http.get('/api/me/continue', () => HttpResponse.json({ ...continueView, ...view }))
const sessions = http.get('/api/me/study-sessions', () => HttpResponse.json([]))
const itemTexts = (list: HTMLElement) =>
  within(list)
    .getAllByRole('listitem')
    .map((li) => li.textContent?.replace(/\s+/g, ' ').trim())

describe('home em inglês', () => {
  it('próxima ação, onde você está e pendências', async () => {
    server.use(...signedIn({ locale: 'en' }))
    server.use(sessions, withContinue({ reviewsToGive: 1 }))
    renderApp('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'Pick up where you left off' })).toBeInTheDocument()
    expect(screen.getByText('Hi, Lia')).toBeInTheDocument()
    const next = await screen.findByRole('region', { name: 'Next action' })
    expect(await within(next).findByRole('link', { name: 'Start: Terminal e shell' })).toHaveAttribute('href', '/topicos/terminal-shell')
    const where = screen.getByRole('region', { name: 'Where you are' })
    expect(await within(where).findByText(/Stage 1 of/)).toBeInTheDocument()
    expect(within(where).getByText('Area: Ciência da Computação')).toBeInTheDocument()
    expect(within(where).getByRole('list', { name: 'Core track stages' })).toBeInTheDocument()
    expect(within(where).getByText('topics demonstrated in the core track')).toBeInTheDocument()
    expect(within(where).getByRole('link', { name: 'See detailed progress' })).toHaveAttribute('href', '/progresso')
    const pending = screen.getByRole('region', { name: 'To do' })
    expect(within(pending).getByRole('link', { name: '1 review waiting for you' })).toHaveAttribute('href', '/time')
  })

  it('o que avançou e o que falta, com rótulos e plural em inglês', async () => {
    server.use(...signedIn({ locale: 'en' }))
    server.use(
      sessions,
      http.get('/api/me/activity', () =>
        HttpResponse.json({
          days: 7, tz: 'UTC', from: at,
          events: [
            { type: 'resource_opened', at, topicId: 'terminal-shell', refId: 'r1' },
            { type: 'resource_opened', at, topicId: 'terminal-shell', refId: 'r2' },
            { type: 'evidence_created', at, topicId: 'terminal-shell', refId: 'e1' },
          ],
          topics: [{ topicId: 'terminal-shell', statusAtStart: 'not_started', statusNow: 'exploring' }],
        }),
      ),
      http.get('/api/me/study-gaps', () => HttpResponse.json([{ kind: 'evidence_without_review', topicId: 'terminal-shell', refId: 'e1' }])),
    )
    renderApp('/')
    const adv = await screen.findByRole('region', { name: 'What moved forward' })
    const changes = await within(adv).findByRole('list', { name: 'Status changes' })
    expect(itemTexts(changes)).toEqual([expect.stringMatching(/Terminal e shell.*Not started.*to.*Exploring/)])
    const records = within(adv).getByRole('list', { name: 'Records' })
    expect(itemTexts(records)).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^2 resources opened.*opening a resource counts as exploring, not as mastery/),
        expect.stringMatching(/^1 piece of evidence recorded/),
      ]),
    )
    const gap = screen.getByRole('region', { name: "What's missing" })
    expect(await within(gap).findByRole('link', { name: 'Request a review: Terminal e shell' })).toHaveAttribute('href', '/topicos/terminal-shell#trabalho')
    expect(within(gap).getByText(/Prerequisites guide, they don't block/)).toBeInTheDocument()
  })

  it('sessão de estudo em inglês', async () => {
    server.use(...signedIn({ locale: 'en' }))
    server.use(sessions)
    renderApp('/')
    const form = await screen.findByRole('form', { name: 'Study session' })
    expect(within(form).getByLabelText('Session mode')).toBeInTheDocument()
    expect(within(form).getByRole('button', { name: 'Start session' })).toBeInTheDocument()
  })
})

describe('home em inglês — conteúdo e vocabulário', () => {
  it('títulos de tópico que caíram no pt-BR levam lang="pt-BR" (próxima ação, o que avançou, o que falta)', async () => {
    server.use(...signedIn({ locale: 'en' }))
    server.use(
      sessions,
      http.get('/api/curriculum', () => HttpResponse.json(roadmapMissingEn)),
      http.get('/api/me/activity', () =>
        HttpResponse.json({
          days: 7, tz: 'UTC', from: at,
          events: [{ type: 'resource_opened', at, topicId: 'terminal-shell', refId: 'r1' }],
          topics: [{ topicId: 'terminal-shell', statusAtStart: 'not_started', statusNow: 'exploring' }],
        }),
      ),
      http.get('/api/me/study-gaps', () => HttpResponse.json([{ kind: 'evidence_without_review', topicId: 'terminal-shell', refId: 'e1' }])),
    )
    renderApp('/')
    const next = await screen.findByRole('region', { name: 'Next action' })
    const start = await within(next).findByRole('link', { name: 'Start: Terminal e shell' })
    expect(within(start).getByText('Terminal e shell')).toHaveAttribute('lang', 'pt-BR')
    const adv = await screen.findByRole('region', { name: 'What moved forward' })
    const changes = await within(adv).findByRole('list', { name: 'Status changes' })
    expect(within(changes).getByRole('link', { name: 'Terminal e shell' }).closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
    const gap = screen.getByRole('region', { name: "What's missing" })
    const request = await within(gap).findByRole('link', { name: 'Request a review: Terminal e shell' })
    expect(within(request).getByText('Terminal e shell')).toHaveAttribute('lang', 'pt-BR')
  })

  it('os modos semanais vêm do catálogo (vocabulário de UI); id fora do catálogo usa o texto da policy com lang="pt-BR"', async () => {
    server.use(...signedIn({ locale: 'en', weeklyMode: 'compact' }))
    server.use(
      sessions,
      http.get('/api/curriculum/policies', () =>
        HttpResponse.json({
          ...policies,
          weeklyModes: [
            ...policies.weeklyModes,
            { id: 'sabbatical', title: 'Sabático', time: 'Uma semana', description: 'Mergulho.', completesMilestones: true },
          ],
        }),
      ),
    )
    const { user } = renderApp('/')
    const form = await screen.findByRole('form', { name: 'Study session' })
    const select = within(form).getByLabelText('Session mode')
    const names = within(select).getAllByRole('option').map((o) => o.textContent)
    expect(names).toEqual(['Survival · 2 × 25 min/week', 'Compact · ~90 min/week', 'Exceptional rescue · 10 min', 'Sabático'])
    expect(within(select).getByRole('option', { name: 'Sabático' })).toHaveAttribute('lang', 'pt-BR')
    expect(within(form).getByText(/About 90 minutes a week\. One short, complete cycle a week/)).toBeInTheDocument()
    await user.selectOptions(select, 'sabbatical')
    expect(within(form).getByText(/Uma semana\. Mergulho\./).closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
  })
})
