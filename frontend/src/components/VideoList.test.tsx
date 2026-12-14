import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { resource } from '../test/fixtures'
import { VideoList } from './VideoList'

const video = { ...resource, id: 'v1', title: 'Lecture 12: Linking', format: 'video' as const, url: 'https://www.youtube.com/watch?v=abc123XYZ_0' }

describe('lista de vídeos', () => {
  it('depois do play, o foco vai para o player em vez de se perder', async () => {
    const user = userEvent.setup()
    render(<VideoList videos={[video]} />)
    await user.click(screen.getByRole('button', { name: 'Assistir: Lecture 12: Linking' }))
    expect(screen.getByTitle('Lecture 12: Linking')).toHaveFocus()
  })

  it('pelo teclado também: Enter no play foca o player', async () => {
    const user = userEvent.setup()
    render(<VideoList videos={[video]} />)
    screen.getByRole('button', { name: 'Assistir: Lecture 12: Linking' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.getByTitle('Lecture 12: Linking')).toHaveFocus()
  })
})
