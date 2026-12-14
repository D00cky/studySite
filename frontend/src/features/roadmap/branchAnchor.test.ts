import { describe, expect, it } from 'vitest'
import type { Stage } from '../../api/types'
import { branchAnchor } from './branchAnchor'

const stage = (id: string, order: number, kind: Stage['kind'], dependsOn: string[] = []): Stage => ({
  id,
  order,
  kind,
  title: id,
  summary: '',
  area: 'cs',
  status: 'authored',
  dependsOn,
  mathThreads: [],
  crossCutting: [],
})

const stages = [
  stage('s01-tools', 1, 'core'),
  stage('s06-interp', 6, 'core', ['s01-tools']),
  stage('s08-systems', 8, 'core', ['s06-interp']),
  stage('s14-security', 14, 'core', ['s08-systems']),
  stage('b-frontend', 101, 'branch', ['s01-tools']),
]

describe('branchAnchor: a etapa do tronco de onde o ramo sai', () => {
  it('é a etapa core de maior order entre as dependências do ramo', () => {
    const systems = stage('b-systems', 104, 'branch', ['s06-interp', 's08-systems', 's01-tools'])
    expect(branchAnchor(systems, stages)?.id).toBe('s08-systems')
  })

  it('ignora dependências que são outros ramos ou ids desconhecidos', () => {
    const red = stage('b-red-team', 113, 'branch', ['s14-security', 'b-frontend', 'nao-existe'])
    expect(branchAnchor(red, stages)?.id).toBe('s14-security')
  })

  it('Red e Blue saem da mesma etapa, sem depender um do outro', () => {
    const red = stage('b-red-team', 113, 'branch', ['s14-security'])
    const blue = stage('b-blue-team', 114, 'branch', ['s14-security'])
    expect(branchAnchor(red, stages)?.id).toBe('s14-security')
    expect(branchAnchor(blue, stages)?.id).toBe('s14-security')
  })

  it('ramo sem etapa core em dependsOn não tem ponto de saída', () => {
    expect(branchAnchor(stage('b-solto', 120, 'branch', ['b-frontend']), stages)).toBeUndefined()
    expect(branchAnchor(stage('b-vazio', 121, 'branch'), stages)).toBeUndefined()
  })
})
