import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { ReviewThread } from '../../api/types'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const thread: ReviewThread = {
  request: {
    id: 'r1', groupId: 'g1', evidenceId: 'e1', evidenceTitle: 'Etapas do pipeline', topicId: 'compilation-pipeline',
    requesterId: 'u-lia', requesterName: 'Lia', question: 'Minha explicação do linking está certa?', status: 'open',
    createdAt: '2026-10-18T10:00:00Z', updatedAt: '2026-10-18T10:00:00Z',
  },
  evidence: {
    id: 'e1', userId: 'u-lia', authorName: 'Lia', groupId: 'g1', topicId: 'compilation-pipeline', kind: 'repository',
    title: 'Etapas do pipeline', body: '### Saídas\n\n```\nsoma.o: ELF relocatable\n```', url: 'https://example.test/repo',
    aiAssistance: 'Pedi explicação do erro de linking.', visibility: 'group', createdAt: '', updatedAt: '',
  },
  feedback: [
    { id: 'f1', authorId: 'u-gabriel', authorName: 'Gabriel', authorRole: 'mentor', verdict: 'changes_requested', body: 'Explique por que sem_main.c compila com -c.', createdAt: '2026-10-18T11:00:00Z' },
  ],
}

function setup(asUser: 'u-lia' | 'u-gabriel', t: ReviewThread = thread) {
  server.use(...signedIn(asUser === 'u-gabriel' ? { id: 'u-gabriel', displayName: 'Gabriel' } : {}))
  server.use(http.get('/api/review-requests/r1', () => HttpResponse.json(t)))
}

describe('revisão', () => {
  it('mostra a evidência, a pergunta, a assistência de IA e o histórico de feedback', async () => {
    setup('u-gabriel')
    renderApp('/revisoes/r1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Etapas do pipeline' })).toBeInTheDocument()
    expect(screen.getByText('Minha explicação do linking está certa?')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Saídas' })).toBeInTheDocument()
    expect(screen.getByText('soma.o: ELF relocatable', { selector: 'code' })).toBeInTheDocument()
    expect(screen.getByText('Pedi explicação do erro de linking.')).toBeInTheDocument()
    const history = screen.getByRole('region', { name: 'Feedback' })
    expect(within(history).getByText(/Gabriel/)).toBeInTheDocument()
    expect(within(history).getByText('Pediu mudanças')).toBeInTheDocument()
  })

  it('quem revisa pode aprovar', async () => {
    let body: unknown
    setup('u-gabriel')
    server.use(
      http.post('/api/review-requests/r1/feedback', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ ...thread, request: { ...thread.request, status: 'accepted' } }, { status: 201 })
      }),
    )
    const { user } = renderApp('/revisoes/r1')
    await user.click(await screen.findByLabelText('Aprovar'))
    await user.type(screen.getByLabelText('Seu feedback'), 'Explicação correta.')
    await user.click(screen.getByRole('button', { name: 'Enviar feedback' }))
    expect(body).toEqual({ verdict: 'accepted', body: 'Explicação correta.' })
    expect(await screen.findByText('Aprovada')).toBeInTheDocument()
  })

  it('quem pediu só pode comentar', async () => {
    let body: unknown
    setup('u-lia')
    server.use(
      http.post('/api/review-requests/r1/feedback', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json(thread, { status: 201 })
      }),
    )
    const { user } = renderApp('/revisoes/r1')
    await screen.findByLabelText('Seu feedback')
    expect(screen.queryByLabelText('Aprovar')).not.toBeInTheDocument()
    expect(screen.getByText(/não aprova o próprio trabalho/i)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Seu feedback'), 'Sem main, -c para antes do linking.')
    await user.click(screen.getByRole('button', { name: 'Responder' }))
    expect(body).toEqual({ verdict: 'comment', body: 'Sem main, -c para antes do linking.' })
  })

  it('permite assumir a revisão quando ninguém assumiu', async () => {
    let claimed = false
    setup('u-gabriel')
    server.use(
      http.post('/api/review-requests/r1/claim', () => {
        claimed = true
        return HttpResponse.json({ ...thread, request: { ...thread.request, reviewerId: 'u-gabriel', reviewerName: 'Gabriel' } })
      }),
    )
    const { user } = renderApp('/revisoes/r1')
    await user.click(await screen.findByRole('button', { name: 'Assumir revisão' }))
    expect(claimed).toBe(true)
    expect(await screen.findByText(/Revisora\/revisor: Gabriel/)).toBeInTheDocument()
  })

  it('pedido encerrado não aceita novo feedback', async () => {
    setup('u-gabriel', { ...thread, request: { ...thread.request, status: 'closed' } })
    renderApp('/revisoes/r1')
    expect(await screen.findByText('Encerrada')).toBeInTheDocument()
    expect(screen.queryByLabelText('Seu feedback')).not.toBeInTheDocument()
  })

  it('"Encerrar pedido" pede confirmação inline e só envia depois de Confirmar', async () => {
    let closed = 0
    setup('u-lia')
    server.use(
      http.post('/api/review-requests/r1/close', () => {
        closed++
        return HttpResponse.json({ ...thread, request: { ...thread.request, status: 'closed' } })
      }),
    )
    const { user } = renderApp('/revisoes/r1')
    const region = await screen.findByRole('region', { name: 'Encerrar pedido' })
    // Separado do formulário de feedback.
    expect(within(screen.getByRole('form', { name: 'Responder' })).queryByRole('button', { name: /Encerrar/ })).not.toBeInTheDocument()
    await user.click(within(region).getByRole('button', { name: 'Encerrar pedido' }))
    expect(closed).toBe(0)
    expect(within(region).getByText(/Tem certeza\? Encerrar/)).toBeInTheDocument()
    expect(within(region).getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    await user.click(within(region).getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Este pedido foi encerrado.')).toBeInTheDocument()
    expect(closed).toBe(1)
  })

  it('Cancelar não envia o encerramento e devolve o botão', async () => {
    let closed = 0
    setup('u-lia')
    server.use(
      http.post('/api/review-requests/r1/close', () => {
        closed++
        return HttpResponse.json(thread)
      }),
    )
    const { user } = renderApp('/revisoes/r1')
    const region = await screen.findByRole('region', { name: 'Encerrar pedido' })
    await user.click(within(region).getByRole('button', { name: 'Encerrar pedido' }))
    await user.click(within(region).getByRole('button', { name: 'Cancelar' }))
    expect(within(region).queryByText(/Tem certeza/)).not.toBeInTheDocument()
    expect(within(region).getByRole('button', { name: 'Encerrar pedido' })).toHaveFocus()
    expect(closed).toBe(0)
  })

  it('tags de revisão carregam ícone além de texto e cor', async () => {
    setup('u-gabriel')
    renderApp('/revisoes/r1')
    const history = await screen.findByRole('region', { name: 'Feedback' })
    expect(within(history).getByText('Pediu mudanças').querySelector('svg[aria-hidden="true"]')).not.toBeNull()
    expect(screen.getByText('Aberta').querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })
})

describe('revisão em inglês', () => {
  it('quem revisa vê o veredito e as ações em inglês', async () => {
    setup('u-gabriel')
    server.use(...signedIn({ id: 'u-gabriel', displayName: 'Gabriel', locale: 'en', groups: [{ id: 'g1', name: 'Fundamentos', role: 'mentor' }] }))
    renderApp('/revisoes/r1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Etapas do pipeline' })).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Team' })).toHaveAttribute('href', '/time')
    expect(screen.getByRole('region', { name: 'Evidence' })).toBeInTheDocument()
    const history = screen.getByRole('region', { name: 'Feedback' })
    // Um termo só para o mesmo estado (tag do pedido e veredito): "Changes requested".
    expect(within(history).getByText('Changes requested')).toBeInTheDocument()
    expect(within(history).getByText('Mentor')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Verdict' })).toBeInTheDocument()
    expect(screen.getByLabelText('Comment')).toBeInTheDocument()
    expect(screen.getByLabelText('Request changes')).toBeInTheDocument()
    expect(screen.getByLabelText('Accept')).toBeInTheDocument()
    expect(screen.getByLabelText('Your feedback')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send feedback' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Take this review' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close request' })).toBeInTheDocument()
  })
})
