import { describe, expect, it } from 'vitest'
import type { TopicProgress } from '../../api/types'
import { emptyWorkspace, roadmap } from '../../test/fixtures'
import { currentStageId } from './currentStage'

const demonstrated = (id: string): Record<string, TopicProgress> => ({
  [id]: { ...emptyWorkspace.progress, status: 'demonstrated' },
})

describe('currentStageId: onde a pessoa está no roadmap', () => {
  it('é a etapa do tópico "Próximo"', () => {
    expect(currentStageId(roadmap.stages, roadmap.topics, {}, 'compilation-pipeline')).toBe('s03-c-compilation')
  })

  it('pode ser um ramo, se o tópico sugerido estiver nele', () => {
    expect(currentStageId(roadmap.stages, roadmap.topics, {}, 'idor-local-lab')).toBe('b-red-team')
  })

  it('sem sugestão, é a primeira etapa do tronco (por order) com algo por demonstrar', () => {
    expect(currentStageId(roadmap.stages, roadmap.topics, {}, undefined)).toBe('s01-tools')
    expect(currentStageId(roadmap.stages, roadmap.topics, demonstrated('terminal-shell'), undefined)).toBe('s03-c-compilation')
  })

  it('a ordem vem de order, não da ordem do array', () => {
    const shuffled = [...roadmap.stages].reverse()
    expect(currentStageId(shuffled, roadmap.topics, {}, undefined)).toBe('s01-tools')
  })

  it('sugestão com id desconhecido cai na regra do tronco; tudo demonstrado não tem etapa atual', () => {
    expect(currentStageId(roadmap.stages, roadmap.topics, {}, 'nao-existe')).toBe('s01-tools')
    const all = Object.fromEntries(roadmap.topics.map((t) => [t.id, { ...emptyWorkspace.progress, status: 'demonstrated' as const }]))
    expect(currentStageId(roadmap.stages, roadmap.topics, all, undefined)).toBeUndefined()
  })
})
