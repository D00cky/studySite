import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { Note } from '../../api/types'
import { resource } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const note: Note = {
  id: 'n1', userId: 'u-lia', authorName: 'Lia', topicId: 'compilation-pipeline', title: 'Dúvida sobre realloc',
  body: 'Por que o ponteiro muda?', visibility: 'private', createdAt: '', updatedAt: '2026-10-18T10:00:00Z',
}

function setup(locale?: 'en') {
  server.use(...signedIn(locale ? { locale } : {}))
  server.use(
    http.get('/api/me/study-sessions', () =>
      HttpResponse.json([{ id: 's1', mode: 'survival', topicId: 'terminal-shell', startedAt: '2026-10-17T10:00:00Z', endedAt: '2026-10-17T10:25:00Z', summary: 'Testei expansões', restartNote: 'Entender aspas' }]),
    ),
    http.get('/api/me/attempts', () =>
      HttpResponse.json([{ id: 'a1', topicId: 'compilation-pipeline', exerciseId: 'ex-pipeline-stages', prediction: '-c gera .o', status: 'submitted', startedAt: '', updatedAt: '2026-10-17T11:00:00Z' }]),
    ),
    http.get('/api/me/evidence', () =>
      HttpResponse.json([{ id: 'e1', userId: 'u-lia', authorName: 'Lia', topicId: 'compilation-pipeline', kind: 'text', title: 'Etapas do pipeline', body: '', visibility: 'group', createdAt: '', updatedAt: '2026-10-17T12:00:00Z' }]),
    ),
    http.get('/api/me/self-assessments', () =>
      HttpResponse.json([{ id: 'sa1', topicId: 'compilation-pipeline', level: 2, createdAt: '2026-10-17T12:00:00Z' }]),
    ),
    http.get('/api/me/resource-events', () =>
      HttpResponse.json([{ id: 're1', resourceId: 'gcc-overall-options', topicId: 'compilation-pipeline', kind: 'opened', createdAt: '2026-10-17T09:00:00Z' }]),
    ),
    http.get('/api/me/notes', () => HttpResponse.json([note])),
    http.get('/api/curriculum/resources', () => HttpResponse.json([resource])),
  )
}

describe('meu registro', () => {
  it('mantém cada tipo de registro em sua própria seção', async () => {
    setup()
    renderApp('/registro')
    expect(await screen.findByRole('heading', { level: 1, name: 'Histórico' })).toBeInTheDocument()
    expect(await within(screen.getByRole('region', { name: 'Sessões de estudo' })).findByText('Entender aspas')).toBeInTheDocument()
    expect(await within(screen.getByRole('region', { name: 'Tentativas de exercício' })).findByText(/-c gera .o/)).toBeInTheDocument()
    expect(await within(screen.getByRole('region', { name: 'Evidências' })).findByText('Etapas do pipeline')).toBeInTheDocument()
    expect(await within(screen.getByRole('region', { name: 'Autoavaliações' })).findByText(/Explico/)).toBeInTheDocument()
    const consumption = screen.getByRole('region', { name: 'Recursos consultados' })
    expect(await within(consumption).findByText('Overall Options (Using the GNU Compiler Collection)')).toBeInTheDocument()
    expect(within(consumption).queryByText('gcc-overall-options')).not.toBeInTheDocument()
    expect(within(consumption).getByText(/não demonstra domínio/i)).toBeInTheDocument()
  })

  it('o markdown dos registros vira código, sem crases à mostra', async () => {
    setup()
    server.use(
      http.get('/api/me/study-sessions', () =>
        HttpResponse.json([
          {
            id: 's1', mode: 'standard', topicId: 'terminal-shell', startedAt: '2026-10-17T10:00:00Z', endedAt: '2026-10-17T10:25:00Z',
            summary: 'Rodei `gcc -E`', restartNote: 'Entender `"$@"`', nextAction: 'Testar `set -e`',
          },
        ]),
      ),
      http.get('/api/me/attempts', () =>
        HttpResponse.json([{ id: 'a1', topicId: 'compilation-pipeline', exerciseId: 'ex-pipeline-stages', prediction: '`-c` gera `.o`', status: 'submitted', startedAt: '', updatedAt: '2026-10-17T11:00:00Z' }]),
      ),
    )
    renderApp('/registro')
    const sessions = await screen.findByRole('region', { name: 'Sessões de estudo' })
    for (const code of ['gcc -E', '"$@"', 'set -e']) {
      expect((await within(sessions).findByText(code)).tagName).toBe('CODE')
    }
    const attempts = screen.getByRole('region', { name: 'Tentativas de exercício' })
    expect((await within(attempts).findByText('-c')).tagName).toBe('CODE')
    expect(within(attempts).getByText('.o').tagName).toBe('CODE')
    expect(sessions).not.toHaveTextContent('`')
    expect(attempts).not.toHaveTextContent('`')
  })

  it('as tags de tentativa e evidência têm texto, ícone decorativo e cor', async () => {
    setup()
    renderApp('/registro')
    const attempts = await screen.findByRole('region', { name: 'Tentativas de exercício' })
    const evidence = screen.getByRole('region', { name: 'Evidências' })
    for (const tag of [await within(attempts).findByText('Concluída'), await within(evidence).findByText('Compartilhada')]) {
      expect(tag).toHaveClass('tag')
      expect(tag.className).toMatch(/tag-(success|accent)/)
      expect(tag.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
  })

  it('cria nota privada e depois a compartilha com o grupo', async () => {
    let created: unknown
    let updated: unknown
    setup()
    server.use(
      http.post('/api/notes', async ({ request }) => {
        created = await request.json()
        return HttpResponse.json(note, { status: 201 })
      }),
      http.patch('/api/notes/n1', async ({ request }) => {
        updated = await request.json()
        return HttpResponse.json({ ...note, visibility: 'group', groupId: 'g1' })
      }),
    )
    const { user } = renderApp('/registro')
    const notes = await screen.findByRole('region', { name: 'Notas' })
    await user.type(within(notes).getByLabelText('Título da nota'), 'Resumo de ponteiros')
    await user.type(within(notes).getByLabelText('Texto'), 'p + 1 avança sizeof(*p)')
    await user.click(within(notes).getByRole('button', { name: 'Salvar nota' }))
    expect(created).toEqual({ title: 'Resumo de ponteiros', body: 'p + 1 avança sizeof(*p)', visibility: 'private' })
    const item = (await within(notes).findByText('Dúvida sobre realloc')).closest('li')!
    expect(within(item).getByText('Privada')).toBeInTheDocument()
    await user.click(within(item).getByRole('button', { name: 'Compartilhar com Fundamentos' }))
    expect(updated).toEqual({ visibility: 'group', groupId: 'g1' })
  })

  it('ajusta o ritmo semanal sem penalidades', async () => {
    let body: unknown
    setup()
    server.use(
      http.patch('/api/auth/me', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({})
      }),
    )
    const { user } = renderApp('/registro')
    await user.selectOptions(await screen.findByLabelText('Ritmo semanal'), 'survival')
    await user.click(screen.getByRole('button', { name: 'Salvar ritmo' }))
    expect(body).toEqual({ weeklyMode: 'survival' })
  })
})

describe('histórico em inglês', () => {
  it('títulos, seções e rótulos em inglês', async () => {
    setup('en')
    renderApp('/registro')
    expect(await screen.findByRole('heading', { level: 1, name: 'History' })).toBeInTheDocument()
    const sessions = screen.getByRole('region', { name: 'Study sessions' })
    expect(await within(sessions).findByText('Survival')).toBeInTheDocument()
    expect(within(sessions).getByText('Restart note:')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Exercise attempts' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Evidence' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Self-assessments' })).toBeInTheDocument()
    const consumption = screen.getByRole('region', { name: 'Resources used' })
    expect(await within(consumption).findByText(/^Opened/)).toBeInTheDocument()
    expect(within(consumption).getByText(/doesn’t demonstrate mastery/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save note' })).toBeInTheDocument()
    expect(screen.queryByText(/streak|in a row|sequência/i)).not.toBeInTheDocument()
  })
})
