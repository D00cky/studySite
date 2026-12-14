import { describe, expect, it } from 'vitest'
import type { ContinueView, Topic, TopicWorkspace } from '../api/types'
import { server } from '../test/server'
import { findTopic, topics } from './curriculum'
import { mockHandlers } from './handlers'
import { createMockState, mockId } from './scenarios'

// O conteúdo muda enquanto os curadores escrevem overlays: os testes escolhem os tópicos pela
// regra (tem overlay en com título diferente do pt-BR), nunca por id fixo.
const translated = (t: Topic) => {
  const en = findTopic(t.id, 'en')
  return en !== undefined && en.translation?.status !== 'missing' && en.title !== t.title
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(new URL(path, window.location.origin))
  expect(res.ok).toBe(true)
  return (await res.json()) as T
}

function stateIn(locale: 'pt-BR' | 'en') {
  const s = createMockState('vazio')
  s.me.locale = locale
  server.use(...mockHandlers(s))
  return s
}

describe('mock de /api/me/* no idioma do perfil', () => {
  it('locale en: tópico sugerido, motivo e próxima ação saem do dataset en, com as frases do servidor em inglês', async () => {
    stateIn('en')
    const view = await get<ContinueView>('/api/me/continue')
    const suggested = view.suggestedTopic!
    const en = findTopic(suggested.topicId, 'en')!
    expect(suggested.title).toBe(en.title)
    expect(suggested.reason).toBe('Prerequisites have enough foundation and it has not been started yet.')
    expect(view.nextAction.text).toBe(en.firstAction ?? `Read the objective of ${en.title}`)
  })

  it('locale en: exercício em andamento vira "Continue the exercise for <título en>"; pt-BR segue em português', async () => {
    const topic = topics.find((t) => t.exercise && translated(t))
    expect(topic, 'nenhum tópico com exercício e overlay en no conteúdo').toBeDefined()
    const attempt = { id: mockId(), topicId: topic!.id, exerciseId: topic!.exercise!.id, status: 'in_progress' as const, startedAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:30:00Z' }

    stateIn('en').attempts.push(attempt)
    expect((await get<ContinueView>('/api/me/continue')).nextAction.text).toBe(`Continue the exercise for ${findTopic(topic!.id, 'en')!.title}`)

    stateIn('pt-BR').attempts.push(attempt)
    expect((await get<ContinueView>('/api/me/continue')).nextAction.text).toBe(`Continuar o exercício de ${topic!.title}`)
  })

  it('locale en: pré-requisitos que faltam no workspace vêm com título e objetivo en; ?lang=pt-BR explícito vence o perfil', async () => {
    const topic = topics.find((t) => t.prerequisites.some((id) => translated(findTopic(id)!)))
    expect(topic, 'nenhum tópico com pré-requisito traduzido no conteúdo').toBeDefined()
    const prereq = topic!.prerequisites.find((id) => translated(findTopic(id)!))!

    stateIn('en')
    const ws = await get<TopicWorkspace>(`/api/me/topics/${topic!.id}`)
    const missing = ws.missingPrerequisites.find((m) => m.topicId === prereq)!
    expect(missing.title).toBe(findTopic(prereq, 'en')!.title)
    expect(missing.objective).toBe(findTopic(prereq, 'en')!.objective)

    const pt = await get<TopicWorkspace>(`/api/me/topics/${topic!.id}?lang=pt-BR`)
    expect(pt.missingPrerequisites.find((m) => m.topicId === prereq)!.title).toBe(findTopic(prereq)!.title)
  })
})
