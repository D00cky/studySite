import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { continueView } from '../test/fixtures'
import { signedIn } from '../test/handlers'
import { renderApp } from '../test/render'
import { server } from '../test/server'

describe('shell do app', () => {
  it('abre e fecha o menu compacto, e fecha ao navegar', async () => {
    server.use(...signedIn(), http.get('/api/me/study-sessions', () => HttpResponse.json([])))
    const { user, router } = renderApp('/')
    const toggle = await screen.findByRole('button', { name: 'Menu' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveAttribute('aria-controls', 'menu-principal')

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')

    const nav = screen.getByRole('navigation', { name: 'Principal' })
    await user.click(within(nav).getByRole('link', { name: 'Recursos' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/recursos'))
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('nav tem "Progresso" e "Histórico", rótulos curtos que não se confundem', async () => {
    server.use(...signedIn(), http.get('/api/me/study-sessions', () => HttpResponse.json([])))
    renderApp('/')
    const nav = await screen.findByRole('navigation', { name: 'Principal' })
    expect(within(nav).getByRole('link', { name: 'Progresso' })).toHaveAttribute('href', '/progresso')
    expect(within(nav).getByRole('link', { name: 'Histórico' })).toHaveAttribute('href', '/registro')
    expect(within(nav).queryByRole('link', { name: /Meu / })).not.toBeInTheDocument()
  })

  it('reserva "Cursos" no nav', async () => {
    server.use(...signedIn(), http.get('/api/me/study-sessions', () => HttpResponse.json([])))
    renderApp('/')
    const nav = await screen.findByRole('navigation', { name: 'Principal' })
    expect(within(nav).getByRole('link', { name: 'Cursos' })).toHaveAttribute('href', '/cursos')
  })

  it('"Time" mostra quantas revisões há para dar, em texto acessível', async () => {
    server.use(...signedIn())
    server.use(
      http.get('/api/me/study-sessions', () => HttpResponse.json([])),
      http.get('/api/me/continue', () => HttpResponse.json({ ...continueView, reviewsToGive: 2 })),
    )
    renderApp('/')
    const nav = await screen.findByRole('navigation', { name: 'Principal' })
    expect(await within(nav).findByRole('link', { name: 'Time (2 revisões a dar)' })).toHaveAttribute('href', '/time')
  })

  it('sem revisões a dar, "Time" fica sem contagem', async () => {
    server.use(...signedIn(), http.get('/api/me/study-sessions', () => HttpResponse.json([])))
    renderApp('/')
    await screen.findByRole('region', { name: 'Próxima ação' })
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    expect(within(nav).getByRole('link', { name: 'Time' })).toBeInTheDocument()
  })

  it('não tem rodapé com jargão de IDE', async () => {
    server.use(...signedIn(), http.get('/api/me/study-sessions', () => HttpResponse.json([])))
    renderApp('/roadmap')
    await screen.findByRole('navigation', { name: 'Principal' })
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
    expect(screen.queryByText(/UTF-8|⎇/)).not.toBeInTheDocument()
  })

  it('404 explica o erro e oferece caminhos de volta', async () => {
    server.use(...signedIn())
    renderApp('/nao-existe')
    expect(await screen.findByRole('heading', { name: 'Página não encontrada' })).toBeInTheDocument()
    expect(screen.getByText('/nao-existe', { selector: 'code' })).toBeInTheDocument()
    expect(screen.queryByText(/No such file or directory|bash/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar ao início' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Abrir o roadmap' })).toHaveAttribute('href', '/roadmap')
  })
})
