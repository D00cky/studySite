import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

describe('how we study, in English', () => {
  it('section titles and fixed labels are in English (content stays as served)', async () => {
    server.use(...signedIn({ locale: 'en' }))
    renderApp('/como-estudamos')
    expect(await screen.findByRole('heading', { level: 1, name: 'How we study' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Learning cycle' })).toBeInTheDocument()
    const practice = screen.getByRole('region', { name: /Prática deliberada/ })
    expect(within(practice).getByRole('heading', { name: 'Where it comes from' })).toBeInTheDocument()
    expect(within(practice).getByRole('heading', { name: 'Caveats' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Separate records' })).toBeInTheDocument()
    const ai = screen.getByRole('region', { name: 'AI policy' })
    expect(within(ai).getByText('Agreements:')).toBeInTheDocument()
    const modes = screen.getByRole('region', { name: 'Flexible routine' })
    expect(within(modes).getByText(/Does not complete learning milestones/)).toBeInTheDocument()
    expect(within(modes).getByRole('heading', { name: 'A 25-minute session' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Roles in team sessions' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Self-assessment levels' })).toBeInTheDocument()
  })
})
