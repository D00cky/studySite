import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { pendingResource, resource } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

describe('resources in English', () => {
  it('title, filters, count and the suggestion form are in English', async () => {
    server.use(...signedIn({ locale: 'en' }))
    server.use(http.get('/api/curriculum/resources', () => HttpResponse.json([resource, pendingResource])))
    const { user } = renderApp('/recursos')
    expect(await screen.findByRole('heading', { level: 1, name: 'Resources' })).toBeInTheDocument()
    expect(screen.getByLabelText('Search')).toBeInTheDocument()
    const language = screen.getByLabelText('Language')
    expect(within(language).getAllByRole('option').map((o) => o.textContent)).toEqual(['All', 'Portuguese', 'English'])
    expect(screen.getByLabelText('Difficulty')).toBeInTheDocument()
    expect(await screen.findByText('2 resources')).toBeInTheDocument()
    expect(screen.getAllByText('Topics:').length).toBeGreaterThan(0)

    await user.click(screen.getByText('Suggest a resource', { selector: 'summary' }))
    const form = screen.getByRole('form', { name: 'Suggest resource' })
    expect(within(form).getByLabelText('Why use it')).toBeInTheDocument()
    expect(within(form).getByRole('button', { name: 'Send suggestion' })).toBeInTheDocument()
  })
})

describe('resource "why" in the chosen language', () => {
  it('asks with lang=en; a missing "why" is marked pt-BR with "Translation pending", a draft one shows "Unreviewed draft"', async () => {
    let lang: string | null = null
    server.use(...signedIn({ locale: 'en' }))
    server.use(
      http.get('/api/curriculum/resources', ({ request }) => {
        lang = new URL(request.url).searchParams.get('lang')
        return HttpResponse.json([
          { ...resource, translation: { lang: 'en', status: 'missing' } },
          { ...pendingResource, why: 'A community translation.', translation: { lang: 'en', status: 'draft' } },
        ])
      }),
    )
    renderApp('/recursos')
    const why = await screen.findByText('Documentação oficial das opções -E, -S, -c e -o.')
    expect(lang).toBe('en')
    expect(why).toHaveAttribute('lang', 'pt-BR')
    expect(screen.getByText('Translation pending')).toBeInTheDocument()
    expect(screen.getByText('A community translation.')).not.toHaveAttribute('lang')
    expect(screen.getByText('Unreviewed draft')).toBeInTheDocument()
  })
})

describe('translation badges grouped on the resource list', () => {
  it('when most items are missing, one notice on top; only the item that differs keeps its badge', async () => {
    server.use(...signedIn({ locale: 'en' }))
    const missing = { lang: 'en', status: 'missing' }
    server.use(
      http.get('/api/curriculum/resources', () =>
        HttpResponse.json([
          { ...resource, translation: missing },
          { ...pendingResource, translation: missing },
          { ...resource, id: 'r3', title: 'Third', translation: missing },
          { ...pendingResource, id: 'r4', title: 'Fourth', why: 'Draft why.', translation: { lang: 'en', status: 'draft' } },
        ]),
      ),
    )
    renderApp('/recursos')
    expect(await screen.findByText('Descriptions in this section are still in Portuguese (translation pending)')).toBeInTheDocument()
    expect(screen.queryByText('Translation pending')).not.toBeInTheDocument()
    expect(screen.getAllByText('Unreviewed draft')).toHaveLength(1)
  })
})
