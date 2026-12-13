import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { me } from '../../test/fixtures'
import { signedIn, signedOut } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

afterEach(() => localStorage.clear())

// A home, depois de entrar, também lista as sessões de estudo.
const sessions = http.get('/api/me/study-sessions', () => HttpResponse.json([]))

describe('entrar e criar conta em inglês', () => {
  it('login em inglês, com mensagem própria para 401 em vez do detail em pt-BR', async () => {
    localStorage.setItem('studysite-locale', 'en')
    server.use(...signedOut())
    server.use(
      http.post('/api/auth/login', () =>
        HttpResponse.json({ status: 401, detail: 'E-mail ou senha incorretos.' }, { status: 401, headers: { 'Content-Type': 'application/problem+json' } }),
      ),
    )
    const { user } = renderApp('/entrar')
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Email'), 'lia@example.test')
    await user.type(screen.getByLabelText('Password'), 'errada-errada')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password.')
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/cadastro')
  })

  it('cadastro em inglês', async () => {
    localStorage.setItem('studysite-locale', 'en')
    server.use(...signedOut())
    renderApp('/cadastro')
    expect(await screen.findByRole('heading', { name: 'Create account' })).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Password/)).toHaveAccessibleDescription('At least 10 characters.')
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/entrar')
  })

  it('sem login, o seletor de idioma fica na tela de entrar e troca a interface na hora', async () => {
    server.use(...signedOut())
    const { user } = renderApp('/entrar')
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Idioma: Português' }))
    await user.click(screen.getByRole('button', { name: 'English' }))
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    await waitFor(() => expect(localStorage.getItem('studysite-locale')).toBe('en'))
  })

  it('cadastro com a interface em inglês manda o locale e continua em inglês depois de entrar', async () => {
    localStorage.setItem('studysite-locale', 'en')
    let body: Record<string, unknown> = {}
    let profile: typeof me | null = null
    // Depois do cadastro, a pessoa tem o painel; antes, /api/auth/me é 401.
    server.use(...signedIn())
    server.use(
      sessions,
      http.get('/api/auth/me', () => (profile ? HttpResponse.json(profile) : new HttpResponse(null, { status: 401 }))),
      http.post('/api/auth/register', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>
        // Como o backend: locale opcional, padrão pt-BR.
        profile = { ...me, locale: body.locale === 'en' ? 'en' : 'pt-BR' }
        return HttpResponse.json(profile, { status: 201 })
      }),
    )
    const { user } = renderApp('/cadastro')
    await user.type(await screen.findByLabelText('Name'), 'Lia')
    await user.type(screen.getByLabelText('Email'), 'lia@example.test')
    await user.type(screen.getByLabelText(/^Password/), 'senha-bem-longa')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Pick up where you left off' })).toBeInTheDocument()
    expect(body.locale).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })

  it('quem trocou o idioma na tela de entrar continua nele depois do login (o perfil é atualizado)', async () => {
    let profile = { ...me, locale: 'pt-BR' as const as 'pt-BR' | 'en' }
    let signed = false
    const patches: unknown[] = []
    server.use(...signedIn())
    server.use(
      sessions,
      http.get('/api/auth/me', () => (signed ? HttpResponse.json(profile) : new HttpResponse(null, { status: 401 }))),
      http.post('/api/auth/login', () => {
        signed = true
        return HttpResponse.json(profile)
      }),
      http.patch('/api/auth/me', async ({ request }) => {
        const patch = (await request.json()) as { locale: 'pt-BR' | 'en' }
        patches.push(patch)
        profile = { ...profile, ...patch }
        return HttpResponse.json(profile)
      }),
    )
    const { user } = renderApp('/entrar')
    await user.click(await screen.findByRole('button', { name: 'Idioma: Português' }))
    await user.click(screen.getByRole('button', { name: 'English' }))
    await user.type(await screen.findByLabelText('Email'), 'lia@example.test')
    await user.type(screen.getByLabelText('Password'), 'senha-bem-longa')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Pick up where you left off' })).toBeInTheDocument()
    expect(patches).toEqual([{ locale: 'en' }])
    expect(profile.locale).toBe('en')
  })

  it('quem não mexeu no idioma ao entrar segue o idioma do perfil, sem PATCH', async () => {
    localStorage.setItem('studysite-locale', 'pt-BR')
    let signed = false
    const patches: unknown[] = []
    server.use(...signedIn({ locale: 'en' }))
    server.use(
      sessions,
      http.get('/api/auth/me', () => (signed ? HttpResponse.json({ ...me, locale: 'en' }) : new HttpResponse(null, { status: 401 }))),
      http.post('/api/auth/login', () => {
        signed = true
        return HttpResponse.json({ ...me, locale: 'en' })
      }),
      http.patch('/api/auth/me', async ({ request }) => {
        patches.push(await request.json())
        return HttpResponse.json(me)
      }),
    )
    const { user } = renderApp('/entrar')
    await user.type(await screen.findByLabelText('E-mail'), 'lia@example.test')
    await user.type(screen.getByLabelText('Senha'), 'senha-bem-longa')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Pick up where you left off' })).toBeInTheDocument()
    expect(patches).toEqual([])
  })

  it('ao sair, a tela de entrar mantém o idioma em uso e a troca ali não tenta gravar no perfil', async () => {
    let signed = true
    const patches: unknown[] = []
    server.use(...signedIn({ locale: 'en' }))
    server.use(
      sessions,
      http.get('/api/auth/me', () => (signed ? HttpResponse.json({ ...me, locale: 'en' }) : new HttpResponse(null, { status: 401 }))),
      http.post('/api/auth/logout', () => {
        signed = false
        return new HttpResponse(null, { status: 204 })
      }),
      http.patch('/api/auth/me', async ({ request }) => {
        patches.push(await request.json())
        return new HttpResponse(null, { status: 401 })
      }),
    )
    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(localStorage.getItem('studysite-locale')).toBe('en')

    await user.click(screen.getByRole('button', { name: 'Language: English' }))
    await user.click(screen.getByRole('button', { name: 'Português' }))
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    // Sem sessão, a escolha fica só neste navegador: nada de PATCH (que voltaria 401 e desfaria a troca).
    await waitFor(() => expect(localStorage.getItem('studysite-locale')).toBe('pt-BR'))
    expect(patches).toEqual([])
    expect(screen.getByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
  })
})
