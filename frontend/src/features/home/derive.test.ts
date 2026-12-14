import { describe, expect, it } from 'vitest'
import type { ProgressStatus, Roadmap, Stage, TopicProgress, TopicSummary } from '../../api/types'
import { curriculumPosition } from './derive'

// Currículo sintético: 16 etapas do tronco comum com 3 tópicos cada e um ramo com 2.
const stage = (order: number, kind: Stage['kind'] = 'core'): Stage => ({
  id: kind === 'core' ? `s${String(order).padStart(2, '0')}` : `b${order}`,
  order,
  kind,
  title: kind === 'core' ? `Etapa título ${order}` : 'Ramo: fundamentos de frontend',
  summary: '',
  status: 'authored',
  area: kind === 'core' ? 'cs' : 'se',
  dependsOn: [],
  mathThreads: [],
  crossCutting: [],
})
const topic = (stageId: string, n: number): TopicSummary => ({
  id: `${stageId}-t${n}`,
  stage: stageId,
  title: `Tópico ${n} de ${stageId}`,
  status: 'authored',
  objective: '',
  prerequisites: [],
  related: [],
})
// O ramo vem antes no array de propósito: a posição não pode depender da ordem do JSON.
const stages = [stage(101, 'branch'), ...Array.from({ length: 16 }, (_, i) => stage(16 - i))]
const roadmap: Roadmap = {
  areas: [],
  stages,
  topics: stages.flatMap((s) => (s.kind === 'core' ? [1, 2, 3] : [1, 2]).map((n) => topic(s.id, n))),
}

const p = (topicId: string, status: ProgressStatus): TopicProgress => ({
  topicId, status, resourcesOpened: 0, resourcesFinished: 0, attempts: 0, submittedAttempts: 0, evidence: 0,
  sharedEvidence: 0, acceptedReviews: status === 'demonstrated' ? 1 : 0,
})
const progressOf = (entries: [string, ProgressStatus][]) => Object.fromEntries(entries.map(([id, s]) => [id, p(id, s)]))

describe('curriculumPosition', () => {
  const progress = progressOf([
    ['s01-t1', 'demonstrated'], ['s01-t2', 'demonstrated'], ['s01-t3', 'demonstrated'],
    ['s02-t1', 'demonstrated'], ['s02-t2', 'exploring'],
    ['s07-t1', 'demonstrated'], ['s07-t2', 'practicing'],
    ['b101-t1', 'demonstrated'],
  ])

  it('acha a etapa do tópico, o índice entre as 16 do tronco e o placar da etapa', () => {
    const pos = curriculumPosition(roadmap, progress, 's07-t2')!
    expect(pos.stage.id).toBe('s07')
    expect(pos.kind).toBe('core')
    expect(pos.kindLabel).toBe('Tronco comum')
    expect(pos.index).toBe(7)
    expect(pos.coreTotal).toBe(16)
    expect(pos.demonstrated).toBe(1)
    expect(pos.total).toBe(3)
    expect(pos.next?.id).toBe('s08')
    expect(pos.remaining.map((t) => t.id)).toEqual(['s07-t2', 's07-t3'])
  })

  it('soma os demonstrados do tronco sobre todos os tópicos do tronco, e os do ramo à parte', () => {
    const pos = curriculumPosition(roadmap, progress, 's07-t2')!
    expect(pos.coreDemonstrated).toBe(5)
    expect(pos.coreTopicTotal).toBe(48)
    expect(pos.branchDemonstrated).toBe(1)
  })

  it('monta a faixa das etapas do tronco em ordem, com o estado de cada uma', () => {
    const pos = curriculumPosition(roadmap, progress, 's07-t2')!
    expect(pos.strip).toHaveLength(16)
    expect(pos.strip.map((s) => s.index)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1))
    expect(pos.strip[0]).toMatchObject({ state: 'done', demonstrated: 3, total: 3 })
    expect(pos.strip[1]).toMatchObject({ state: 'partial', demonstrated: 1, total: 3 })
    expect(pos.strip[2]).toMatchObject({ state: 'todo', demonstrated: 0 })
    expect(pos.strip[6]).toMatchObject({ state: 'current', demonstrated: 1 })
  })

  it('reconhece tópico de ramo: sem índice no tronco e sem etapa atual na faixa', () => {
    const pos = curriculumPosition(roadmap, progress, 'b101-t2')!
    expect(pos.kind).toBe('branch')
    expect(pos.kindLabel).toBe('Ramo')
    expect(pos.index).toBeUndefined()
    expect(pos.coreTotal).toBe(16)
    expect(pos.demonstrated).toBe(1)
    expect(pos.total).toBe(2)
    expect(pos.strip.some((s) => s.state === 'current')).toBe(false)
  })

  it('sem tópico (ou com um desconhecido), fica na primeira etapa do tronco ainda não concluída', () => {
    expect(curriculumPosition(roadmap, progress, undefined)!.stage.id).toBe('s02')
    expect(curriculumPosition(roadmap, progress, 'nao-existe')!.stage.id).toBe('s02')
    expect(curriculumPosition(roadmap, {}, undefined)!.index).toBe(1)
  })

  it('expõe a etapa em aberto mais antiga do tronco, mesmo quando a posição segue outro tópico', () => {
    expect(curriculumPosition(roadmap, progress, 's07-t2')!.oldestOpen?.id).toBe('s02')
    expect(curriculumPosition(roadmap, progress, undefined)!.oldestOpen?.id).toBe('s02')
  })

  it('sem currículo carregado, não inventa posição', () => {
    expect(curriculumPosition(undefined, progress, 's07-t2')).toBeUndefined()
  })
})
