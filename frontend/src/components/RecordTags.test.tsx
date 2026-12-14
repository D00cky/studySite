import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Attempt, Visibility } from '../api/types'
import { AttemptStatusTag, VisibilityTag } from './RecordTags'

/** Desenho do ícone de cada tag, para conferir que a forma (não só a cor) distingue os estados. */
function iconOf(node: React.ReactElement) {
  const { container, unmount } = render(node)
  const html = container.querySelector('svg')!.innerHTML
  unmount()
  return html
}

describe('tags de registro', () => {
  it.each<[Attempt['status'], string]>([
    ['in_progress', 'Em andamento'],
    ['submitted', 'Concluída'],
    ['abandoned', 'Abandonada'],
  ])('tentativa %s mostra "%s" com ícone decorativo', (status, label) => {
    render(<AttemptStatusTag status={status} />)
    const tag = screen.getByText(label)
    expect(tag).toHaveClass('tag')
    expect(tag.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(tag).toHaveTextContent(new RegExp(`^${label}$`))
  })

  it.each<[Visibility, string]>([
    ['group', 'Compartilhada'],
    ['private', 'Privada'],
  ])('visibilidade %s mostra "%s" com ícone decorativo', (visibility, label) => {
    render(<VisibilityTag visibility={visibility} />)
    const tag = screen.getByText(label)
    expect(tag).toHaveClass('tag')
    expect(tag.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('cada estado tem um ícone de forma própria', () => {
    const attempts = (['in_progress', 'submitted', 'abandoned'] as const).map((s) => iconOf(<AttemptStatusTag status={s} />))
    expect(new Set(attempts).size).toBe(3)
    expect(iconOf(<VisibilityTag visibility="group" />)).not.toBe(iconOf(<VisibilityTag visibility="private" />))
  })
})
