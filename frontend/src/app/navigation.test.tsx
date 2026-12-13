import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { signedIn, signedOut } from '../test/handlers'
import { renderApp } from '../test/render'
import { server } from '../test/server'

function setup() {
  server.use(...signedIn(), http.get('/api/me/study-sessions', () => HttpResponse.json([])))
}

afterEach(() => vi.restoreAllMocks())

describe('navegação acessível', () => {
  it('cada rota tem título próprio no formato "<Página> · StudySite"', async () => {
    setup()
    renderApp('/')
    await screen.findByRole('region', { name: 'Próxima ação' })
    expect(document.title).toBe('Início · StudySite')
  })

  it('não rouba o foco na primeira carga, mesmo com o conteúdo principal já montado', async () => {
    server.use(...signedOut())
    renderApp('/entrar')
    // No login, o main#conteudo existe desde o primeiro render (não há RequireAuth carregando antes).
    expect(await screen.findByRole('main')).toHaveAttribute('id', 'conteudo')
    await screen.findByRole('heading', { level: 1, name: 'Entrar' })
    expect(document.activeElement).toBe(document.body)
  })

  it('com âncora na URL, não leva o foco ao main (a página de destino decide)', async () => {
    setup()
    const { router } = renderApp('/')
    await screen.findByRole('region', { name: 'Próxima ação' })
    await router.navigate('/roadmap#lista')
    await waitFor(() => expect(document.title).toBe('Roadmap · StudySite'))
    expect(document.activeElement).not.toBe(screen.getByRole('main'))
  })

  it('ao navegar, atualiza o título, leva o foco ao conteúdo e volta ao topo', async () => {
    setup()
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { user, router } = renderApp('/')
    const nav = await screen.findByRole('navigation', { name: 'Principal' })
    scrollTo.mockClear()
    await user.click(within(nav).getByRole('link', { name: 'Roadmap' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/roadmap'))
    await waitFor(() => expect(document.title).toBe('Roadmap · StudySite'))
    const main = screen.getByRole('main')
    expect(main).toHaveAttribute('id', 'conteudo')
    await waitFor(() => expect(document.activeElement).toBe(main))
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it('páginas fora do shell também têm título', async () => {
    server.use(...signedOut())
    renderApp('/entrar')
    await screen.findByRole('heading', { level: 1 })
    expect(document.title).toBe('Entrar · StudySite')
  })
})
