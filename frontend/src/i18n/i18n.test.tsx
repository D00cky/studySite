import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { me } from '../test/fixtures'
import { signedIn, signedOut } from '../test/handlers'
import { renderApp } from '../test/render'
import { server } from '../test/server'
import { detectLocale } from './locales'
import { translate } from './translate'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

const sessions = http.get('/api/me/study-sessions', () => HttpResponse.json([]))

describe('idioma da interface', () => {
  it('logada com locale en: navegação em inglês e <html lang="en">', async () => {
    server.use(...signedIn({ locale: 'en' }), sessions)
    renderApp('/')
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    expect(within(nav).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
    expect(within(nav).getByRole('link', { name: 'Progress' })).toHaveAttribute('href', '/progresso')
    expect(screen.getByRole('link', { name: 'Lia' })).toHaveAttribute('title', 'My progress')
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Use dark theme' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Start focus' })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
  })

  it('trocar no seletor grava o locale no perfil e a interface muda', async () => {
    let patched: unknown
    server.use(...signedIn())
    server.use(
      sessions,
      http.patch('/api/auth/me', async ({ request }) => {
        patched = await request.json()
        return HttpResponse.json({ ...me, ...(patched as object) })
      }),
    )
    const { user } = renderApp('/')
    const nav = await screen.findByRole('navigation', { name: 'Principal' })
    expect(within(nav).getByRole('link', { name: 'Início' })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('pt-BR')

    const trigger = screen.getByRole('button', { name: 'Idioma: Português' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    // cada idioma aparece escrito no próprio idioma, com lang no item
    expect(screen.getByRole('button', { name: 'Português' })).toHaveAttribute('aria-pressed', 'true')
    const english = screen.getByRole('button', { name: 'English' })
    expect(english).toHaveAttribute('lang', 'en')
    await user.click(english)

    await waitFor(() => expect(patched).toEqual({ locale: 'en' }))
    const mainNav = await screen.findByRole('navigation', { name: 'Main' })
    expect(within(mainNav).getByRole('link', { name: 'Home' })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
    // Escolha com o mouse: o foco não salta de volta para o botão (sem anel de foco surgindo do nada).
    expect(screen.getByRole('button', { name: 'Language: English' })).not.toHaveFocus()
  })

  it('escolha pelo teclado devolve o foco ao botão do seletor', async () => {
    server.use(...signedIn(), sessions)
    server.use(http.patch('/api/auth/me', async ({ request }) => HttpResponse.json({ ...me, ...((await request.json()) as object) })))
    const { user } = renderApp('/')
    const trigger = await screen.findByRole('button', { name: 'Idioma: Português' })
    trigger.focus()
    await user.keyboard('{Enter}')
    screen.getByRole('button', { name: 'English' }).focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('button', { name: 'Language: English' })).toHaveFocus()
  })

  it('o botão do seletor tem um globo decorativo antes do nome, sem mudar o nome acessível', async () => {
    server.use(...signedIn(), sessions)
    renderApp('/')
    const trigger = await screen.findByRole('button', { name: 'Idioma: Português' })
    const globe = trigger.querySelector('svg')
    expect(globe).toHaveAttribute('aria-hidden', 'true')
    expect(globe!.compareDocumentPosition(within(trigger).getByText('Português')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('no menu (celular), o seletor de idioma vem antes dos links de navegação', async () => {
    server.use(...signedIn(), sessions)
    renderApp('/')
    const nav = await screen.findByRole('navigation', { name: 'Principal' })
    const trigger = screen.getByRole('button', { name: 'Idioma: Português' })
    expect(trigger.compareDocumentPosition(within(nav).getByRole('link', { name: 'Início' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('Esc fecha o seletor e devolve o foco ao botão', async () => {
    server.use(...signedIn(), sessions)
    const { user } = renderApp('/')
    const trigger = await screen.findByRole('button', { name: 'Idioma: Português' })
    await user.click(trigger)
    await user.keyboard('{Escape}')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'English' })).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('a troca de idioma invalida as consultas de currículo', async () => {
    server.use(...signedIn())
    server.use(
      sessions,
      http.patch('/api/auth/me', async ({ request }) => HttpResponse.json({ ...me, ...((await request.json()) as object) })),
    )
    const { user, queryClient } = renderApp('/')
    await screen.findByRole('navigation', { name: 'Principal' })
    await waitFor(() => expect(queryClient.getQueryState(['curriculum', 'roadmap', 'pt-BR'])?.status).toBe('success'))
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    await user.click(screen.getByRole('button', { name: 'Idioma: Português' }))
    await user.click(screen.getByRole('button', { name: 'English' }))
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ queryKey: ['curriculum'] }))
  })

  it('a troca de idioma busca de novo os dados pessoais (["mine"]), que trazem textos de conteúdo no idioma', async () => {
    let activityCalls = 0
    server.use(...signedIn())
    server.use(
      sessions,
      http.get('/api/me/activity', () => {
        activityCalls++
        return HttpResponse.json({ days: 7, tz: 'UTC', from: '2026-10-12T00:00:00Z', events: [], topics: [] })
      }),
      http.patch('/api/auth/me', async ({ request }) => HttpResponse.json({ ...me, ...((await request.json()) as object) })),
    )
    const { user } = renderApp('/')
    await screen.findByRole('navigation', { name: 'Principal' })
    await waitFor(() => expect(activityCalls).toBeGreaterThan(0))
    const before = activityCalls
    await user.click(screen.getByRole('button', { name: 'Idioma: Português' }))
    await user.click(screen.getByRole('button', { name: 'English' }))
    await screen.findByRole('button', { name: 'Language: English' })
    await waitFor(() => expect(activityCalls).toBeGreaterThan(before))
  })

  it('página não encontrada em inglês, com o endereço em código', async () => {
    server.use(...signedIn({ locale: 'en' }), sessions)
    renderApp('/nao-existe')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByText('/nao-existe').tagName).toBe('CODE')
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')
  })

  it('as requisições levam Accept-Language no idioma da interface, mesmo sem localStorage (modo privado)', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('modo privado')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('modo privado')
    })
    const seen: (string | null)[] = []
    server.use(...signedIn({ locale: 'en' }))
    server.use(
      sessions,
      http.get('/api/me/study-gaps', ({ request }) => {
        seen.push(request.headers.get('Accept-Language'))
        return HttpResponse.json([])
      }),
    )
    renderApp('/')
    await screen.findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(seen.length).toBeGreaterThan(0))
    expect(seen.at(-1)).toBe('en')
  })

  it('sem login, vale o idioma salvo neste navegador', async () => {
    localStorage.setItem('studysite-locale', 'en')
    server.use(...signedOut())
    renderApp('/entrar')
    await waitFor(() => expect(document.documentElement.lang).toBe('en'))
  })
})

describe('detecção e tradução', () => {
  it('sem preferência salva, segue navigator.language; idioma desconhecido cai em pt-BR', () => {
    const lang = vi.spyOn(navigator, 'language', 'get')
    lang.mockReturnValue('en-GB')
    expect(detectLocale()).toBe('en')
    lang.mockReturnValue('pt-PT')
    expect(detectLocale()).toBe('pt-BR')
    lang.mockReturnValue('de-DE')
    expect(detectLocale()).toBe('pt-BR')
    localStorage.setItem('studysite-locale', 'en')
    lang.mockReturnValue('pt-BR')
    expect(detectLocale()).toBe('en')
  })

  it('plural por Intl.PluralRules, número formatado e chave ausente devolvida como está', () => {
    expect(translate('pt-BR', 'app.nav.reviewsToGive', { count: 1 })).toBe('1 revisão a dar')
    expect(translate('pt-BR', 'app.nav.reviewsToGive', { count: 1200 })).toBe('1.200 revisões a dar')
    expect(translate('en', 'app.nav.reviewsToGive', { count: 1 })).toBe('1 review to give')
    expect(translate('en', 'app.nav.reviewsToGive', { count: 3 })).toBe('3 reviews to give')
    expect(translate('en', 'app.nao.existe')).toBe('app.nao.existe')
  })

  it('zero em pt-BR usa o plural ("0 revisões"), como se escreve no Brasil, apesar do CLDR', () => {
    expect(translate('pt-BR', 'app.nav.reviewsToGive', { count: 0 })).toBe('0 revisões a dar')
    expect(translate('en', 'app.nav.reviewsToGive', { count: 0 })).toBe('0 reviews to give')
  })
})
