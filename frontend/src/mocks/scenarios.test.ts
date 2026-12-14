import { describe, expect, it } from 'vitest'
import { createMockState, SCENARIOS } from './scenarios'

describe('dados do modo mock', () => {
  // A tela já rotula a previsão ("Previsão:", "Sua previsão:"); o dado não repete o rótulo.
  it.each(SCENARIOS)('cenário %s: as previsões não começam com "Minha previsão:"', (scenario) => {
    const predictions = createMockState(scenario).attempts.map((a) => a.prediction ?? '')
    for (const p of predictions) expect(p).not.toMatch(/^Minha previsão/i)
  })
})
