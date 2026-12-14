import { describe, expect, it } from 'vitest'
import type { Stage } from '../api/types'
import { formatMinutesIn } from './format'
import { labelsFor, STAGE_KIND_LABEL } from './labels'

describe('STAGE_KIND_LABEL', () => {
  it('nomeia os dois tipos de etapa em português', () => {
    const expected: Record<Stage['kind'], string> = { core: 'Tronco comum', branch: 'Ramo' }
    expect(STAGE_KIND_LABEL).toEqual(expected)
  })
})

describe('rótulos por idioma', () => {
  it('pt-BR e en vêm do catálogo common', () => {
    expect(labelsFor('pt-BR').progress.evidence).toBe('Com evidência')
    expect(labelsFor('en').progress.evidence).toBe('Has evidence')
    expect(labelsFor('en').stageKind).toEqual({ core: 'Core track', branch: 'Branch' })
    expect(labelsFor('en').requestStatus.open).toBe('Awaiting review')
    expect(labelsFor('en').format.lab).toBe('Lab')
    expect(labelsFor('en').courseAccess['free-enrollment']).toBe('Free enrollment')
    expect(labelsFor('en').platform.edx).toBe('edX')
  })

  it('cada mapa tem as mesmas chaves nos dois idiomas', () => {
    const pt = labelsFor('pt-BR')
    const en = labelsFor('en')
    for (const k of Object.keys(pt) as (keyof typeof pt)[]) expect(Object.keys(en[k]).sort(), k).toEqual(Object.keys(pt[k]).sort())
  })

  it('minutos no formato de cada idioma', () => {
    expect(formatMinutesIn('pt-BR', 250)).toBe('4h10')
    expect(formatMinutesIn('pt-BR', 50)).toBe('50 min')
    expect(formatMinutesIn('en', 250)).toBe('4h 10m')
    expect(formatMinutesIn('en', 120)).toBe('2h')
  })
})
