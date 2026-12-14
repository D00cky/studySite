import { http, HttpResponse } from 'msw'
import { csrfHandler } from '../mocks/common'
import * as f from './fixtures'

/** Handlers de uma pessoa autenticada com dados básicos; testes sobrescrevem o que precisarem. */
export function signedIn(overrides: Partial<typeof f.me> = {}) {
  return [
    http.get('/api/auth/me', () => HttpResponse.json({ ...f.me, ...overrides })),
    csrfHandler(),
    http.get('/api/me/continue', () => HttpResponse.json(f.continueView)),
    http.get('/api/curriculum', () => HttpResponse.json(f.roadmap)),
    http.get('/api/curriculum/policies', () => HttpResponse.json(f.policies)),
    http.get('/api/me/progress', () => HttpResponse.json({})),
    http.get('/api/me/focus-blocks/current', () => new HttpResponse(null, { status: 204 })),
    http.get('/api/me/metrics', () => HttpResponse.json(f.emptyMetrics)),
    http.get('/api/me/evidence', () => HttpResponse.json([])),
    http.get('/api/me/review-requests', () => HttpResponse.json({ requested: [], toReview: [] })),
    http.get('/api/me/focus-calendar', () =>
      HttpResponse.json({ year: null, from: '2025-10-20', to: '2026-10-18', days: [], years: [2026] }),
    ),
    // Painel pessoal sem nada na janela e sem lacunas; testes do painel sobrescrevem.
    http.get('/api/me/activity', () =>
      HttpResponse.json({ days: 7, tz: 'UTC', from: '2026-10-12T00:00:00Z', events: [], topics: [] }),
    ),
    http.get('/api/me/study-gaps', () => HttpResponse.json([])),
    http.get('/api/curriculum/courses', () => HttpResponse.json([])),
    // Paleta (Ctrl+K) busca conceitos de linguagem; sem nenhum por padrão.
    http.get('/api/curriculum/languages', () => HttpResponse.json({ tracks: [], concepts: [] })),
  ]
}

export function signedOut() {
  return [
    http.get('/api/auth/me', () => new HttpResponse(null, { status: 401 })),
    csrfHandler(),
  ]
}
