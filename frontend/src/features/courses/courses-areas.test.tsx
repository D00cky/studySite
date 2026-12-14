import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { Course } from '../../api/types'
import { course } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

// Curso de um ramo de cyber: Red e Blue entram no grupo "Ramos" do filtro, com o nome sem "Ramo:".
const redCourse: Course = {
  ...course,
  id: 'red-lab-course',
  title: 'Laboratório de autorização',
  url: 'https://example.test/red',
  stages: ['b-red-team'],
  topics: ['idor-local-lab'],
  units: [],
}

describe('cursos e os ramos Red/Blue', () => {
  it('o filtro de etapa lista Red Team e Blue Team entre os ramos, e o grupo usa o título do ramo', async () => {
    server.use(...signedIn())
    server.use(
      http.get('/api/me/study-sessions', () => HttpResponse.json([])),
      http.get('/api/curriculum/courses', () => HttpResponse.json([course, redCourse])),
    )
    renderApp('/cursos?etapa=b-red-team')
    await waitFor(() => expect(screen.getAllByRole('link', { name: /^Abrir curso: / })).toHaveLength(1))
    const stage = screen.getByLabelText('Etapa')
    const branches = stage.querySelector<HTMLElement>('optgroup[label="Ramos"]')!
    expect(within(branches).getByRole('option', { name: 'Ataque autorizado' })).toHaveValue('b-red-team')
    expect(within(branches).getByRole('option', { name: 'Detecção e resposta' })).toHaveValue('b-blue-team')
    expect(stage.querySelector('optgroup[label="Tronco comum"] option[value="b-red-team"]')).toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: 'Ataque autorizado' })).toBeInTheDocument()
  })
})
