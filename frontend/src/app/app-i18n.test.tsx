import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { continueView, course, resource } from '../test/fixtures'
import { signedIn, signedOut } from '../test/handlers'
import { renderApp } from '../test/render'
import { server } from '../test/server'

const projects = [
  { id: 'build-a-compiler', title: 'Construa um compilador', status: 'authored', cumulative: false, track: 'build', question: '?', topics: [], milestoneCount: 1, minutes: 25 },
]

function english() {
  server.use(...signedIn({ locale: 'en' }))
  server.use(
    http.get('/api/me/study-sessions', () => HttpResponse.json([])),
    http.get('/api/curriculum/projects', () => HttpResponse.json(projects)),
    http.get('/api/curriculum/courses', () => HttpResponse.json([course])),
    http.get('/api/curriculum/resources', ({ request }) => {
      const q = new URL(request.url).searchParams.get('q') ?? ''
      return HttpResponse.json(q === 'comp' ? [{ ...resource, title: 'Guia de comp' }] : [])
    }),
  )
}

afterEach(() => localStorage.clear())

describe('shell em inglês', () => {
  it('paleta de comandos: título, campo, sugestões, tipos e aviso de nova aba', async () => {
    english()
    server.use(
      http.get('/api/me/continue', () =>
        HttpResponse.json({ ...continueView, nextAction: { kind: 'continue_attempt', text: 'Termine a tentativa.', topicId: 'compilation-pipeline' } }),
      ),
    )
    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'Search' }))
    const dialog = screen.getByRole('dialog', { name: 'Search the site' })
    const input = within(dialog).getByRole('combobox', { name: 'Search topics, projects and resources' })
    const list = within(dialog).getByRole('listbox', { name: 'Suggestions' })
    expect(await within(list).findByRole('option', { name: /Next action.*Termine a tentativa/ })).toBeInTheDocument()
    expect(within(list).getByRole('option', { name: /Topic.*O pipeline de compilação.*Current stage:/ })).toBeInTheDocument()

    await user.type(input, 'comp')
    const results = within(dialog).getByRole('listbox', { name: 'Results' })
    expect(await within(results).findByRole('option', { name: /Project.*Construa um compilador.*Build your own/ })).toBeInTheDocument()
    expect(await within(results).findByRole('option', { name: /Resource.*Guia de comp.*\(opens in a new tab\)/ })).toBeInTheDocument()

    await user.clear(input)
    await user.type(input, 'zzzz')
    expect(await screen.findByText('Nothing found for “zzzz”.')).toBeInTheDocument()
  })

  it('título da aba vem da rota, no idioma da interface', async () => {
    english()
    const { router } = renderApp('/')
    await waitFor(() => expect(document.title).toBe('Home · StudySite'))
    await router.navigate('/roadmap')
    await waitFor(() => expect(document.title).toBe('Roadmap · StudySite'))
    await router.navigate('/registro')
    await waitFor(() => expect(document.title).toBe('History · StudySite'))
  })

  it('sem login, a tela de entrar também dá o título em inglês', async () => {
    localStorage.setItem('studysite-locale', 'en')
    server.use(...signedOut())
    renderApp('/entrar')
    await waitFor(() => expect(document.title).toBe('Sign in · StudySite'))
  })
})
