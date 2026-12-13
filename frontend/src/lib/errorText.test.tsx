import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { api } from '../api/client'
import { ErrorMessage } from '../components/Status'
import { renderIn } from '../test/render'
import { server } from '../test/server'

/** Erro real do client para uma resposta sem Problem Details (sem `detail`). */
async function errorFor(status: number) {
  server.use(http.get('/api/probe', () => new HttpResponse(null, { status })))
  return api.get('/api/probe').catch((e: unknown) => e)
}

describe('texto de erro sem detail da API', () => {
  it('429 em inglês: "Too many attempts…", sem cair num texto em português', async () => {
    renderIn('en', <ErrorMessage error={await errorFor(429)} />)
    expect(screen.getByRole('alert')).toHaveTextContent(/^Too many attempts/)
  })

  it('5xx em inglês: mensagem própria de falha do servidor', async () => {
    renderIn('en', <ErrorMessage error={await errorFor(503)} />)
    expect(screen.getByRole('alert')).toHaveTextContent(/^The server had a problem/)
  })

  it('em pt-BR, sem detail, o texto vem do catálogo pelo status', async () => {
    renderIn('pt-BR', <ErrorMessage error={await errorFor(429)} />)
    expect(screen.getByRole('alert')).toHaveTextContent(/^Muitas tentativas/)
  })

  it('o detail da API continua valendo em pt-BR', async () => {
    server.use(
      http.get('/api/probe', () =>
        HttpResponse.json({ status: 429, detail: 'Espere 5 minutos.' }, { status: 429, headers: { 'Content-Type': 'application/problem+json' } }),
      ),
    )
    const error = await api.get('/api/probe').catch((e: unknown) => e)
    renderIn('pt-BR', <ErrorMessage error={error} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Espere 5 minutos.')
  })
})
