import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ProgressStatus } from '../api/types'
import { PROGRESS_TONE } from '../lib/format'
import { ProgressTag } from './ProgressTag'

const CASES: Array<[ProgressStatus, label: string, className: string]> = [
  ['not_started', 'Não iniciado', 'status-not-started'],
  ['exploring', 'Explorando', 'status-exploring'],
  ['practicing', 'Praticando', 'status-practicing'],
  ['evidence', 'Com evidência', 'status-evidence'],
  ['demonstrated', 'Demonstrado', 'status-demonstrated'],
]

describe('ProgressTag', () => {
  it.each(CASES)('%s mostra o texto "%s" e a classe %s', (status, label, className) => {
    render(<ProgressTag status={status} />)
    const tag = screen.getByText(label)
    expect(tag).toHaveClass('tag', className)
    // O ícone só reforça o texto: fica fora da árvore de acessibilidade.
    const icon = tag.querySelector('svg')
    expect(icon).not.toBeNull()
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(tag).toHaveTextContent(new RegExp(`^${label}$`))
  })

  it('cada estado tem uma classe própria (explorando ≠ praticando)', () => {
    const classes = Object.values(PROGRESS_TONE)
    expect(new Set(classes).size).toBe(classes.length)
  })

  it('o ícone enche conforme o ciclo avança e só o demonstrado tem check', () => {
    const fills = CASES.map(([status]) => {
      const { container, unmount } = render(<ProgressTag status={status} />)
      const svg = container.querySelector('svg')!
      const result = { status, filled: svg.querySelectorAll('[fill="currentColor"]').length, check: svg.querySelector('.status-check') !== null }
      unmount()
      return result
    })
    expect(fills.map((f) => f.filled)).toEqual([0, 1, 1, 1, 1])
    expect(fills.map((f) => f.check)).toEqual([false, false, false, false, true])
    const shapes = CASES.map(([status]) => {
      const { container, unmount } = render(<ProgressTag status={status} />)
      const html = container.querySelector('svg')!.innerHTML
      unmount()
      return html
    })
    expect(new Set(shapes).size).toBe(shapes.length)
  })
})
