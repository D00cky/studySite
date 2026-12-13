import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { emptyWorkspace, roadmap, roadmapMissingEn, topicPage } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

/** A API devolve o texto das áreas no idioma pedido (?lang=en). */
const englishRoadmap = {
  ...roadmap,
  areas: [
    { id: 'cs', title: 'Computer Science', description: 'How the machine and software work.' },
    { id: 'se', title: 'Software Engineering', description: 'Building and running systems.' },
    { id: 'cyber', title: 'Cybersecurity', description: 'Authorized attack and defense.' },
  ],
}

function english() {
  server.use(...signedIn({ locale: 'en' }))
  server.use(
    http.get('/api/curriculum', () => HttpResponse.json(englishRoadmap)),
    http.get('/api/me/progress', () =>
      HttpResponse.json({ 'compilation-pipeline': { ...emptyWorkspace.progress, status: 'demonstrated', acceptedReviews: 1 } }),
    ),
    http.get('/api/curriculum/topics/compilation-pipeline', () => HttpResponse.json(topicPage)),
  )
}

describe('roadmap em inglês', () => {
  it('lista: grupos, "Next", "You are here", contagem e filtros', async () => {
    english()
    const { user } = renderApp('/roadmap')
    expect(await screen.findByRole('heading', { level: 1, name: 'Roadmap' })).toBeInTheDocument()
    expect(screen.getByText('CS, software engineering and security')).toBeInTheDocument()
    const core = within(await screen.findByRole('region', { name: 'Computer Science' })).getByRole('list', { name: 'Core track' })
    const link = within(core).getByRole('link', { name: 'Terminal e shell' })
    expect(await within(link.closest('li')!).findByText('Next')).toBeInTheDocument()
    expect(within(core).getByText('You are here')).toBeInTheDocument()
    const branches = within(screen.getByRole('region', { name: 'Software Engineering' })).getByRole('list', {
      name: 'Optional branches',
    })
    const branch = within(branches)
      .getByRole('heading', { level: 3, name: /fundamentos de frontend/i })
      .closest('details')!
    // Dentro de "Optional branches" a tag [Branch] só repetiria o grupo.
    expect(within(branch.querySelector('summary')!).queryByText('Branch')).not.toBeInTheDocument()
    expect(within(core).getAllByText(/1\/1 demonstrated/).length).toBeGreaterThan(0)
    expect(within(core).getByRole('button', { name: 'Details for O pipeline de compilação' })).toBeInTheDocument()
    expect(
      within(screen.getByRole('link', { name: 'Processos e syscalls' }).closest('li')!).getByText('Planned lesson'),
    ).toBeInTheDocument()

    const legend = screen.getByRole('list', { name: 'Legend' })
    expect(within(legend).getByText('Has evidence')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Search topics'), 'compilacao')
    expect(screen.getByRole('status')).toHaveTextContent('1 topic')
    expect(screen.getByLabelText('Stage')).toBeInTheDocument()
    expect(screen.getByLabelText('Complete lessons only')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'View' })).toBeInTheDocument()
  })

  it('trilha e painel lateral', async () => {
    english()
    const { user } = renderApp('/roadmap')
    await user.click(await screen.findByRole('button', { name: 'Trail' }))
    expect(screen.getByRole('list', { name: 'Core track trail' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /O pipeline de compilação.*Demonstrated/ }))
    const panel = await screen.findByRole('dialog', { name: 'O pipeline de compilação' })
    expect(within(panel).getByRole('link', { name: 'Open lesson' })).toHaveAttribute('href', '/topicos/compilation-pipeline')
    expect(within(panel).getByRole('button', { name: 'Close panel' })).toBeInTheDocument()
    expect(within(panel).getByRole('heading', { name: /Starter kit/ })).toBeInTheDocument()
  })

  it('grafo: ajuda, nós e dependências', async () => {
    english()
    const { user } = renderApp('/roadmap')
    await user.click(await screen.findByRole('button', { name: 'Dependencies' }))
    expect(screen.getByRole('group', { name: 'Dependency graph between topics' })).toBeInTheDocument()
    const node = screen.getByRole('button', { name: /O pipeline de compilação — Demonstrated/ })
    node.focus()
    await user.keyboard('{Enter}')
    const details = screen.getByRole('region', { name: 'Selected topic' })
    expect(within(details).getByRole('heading', { name: 'Prerequisites' })).toBeInTheDocument()
    expect(within(details).getByRole('heading', { name: 'Unlocks' })).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: 'Open topic' })).toHaveAttribute('href', '/topicos/compilation-pipeline')
  })
})

describe('roadmap em inglês — áreas e times', () => {
  it('a lista agrupa por área, com Red Team e Blue Team como ramos separados e filtro "Area"', async () => {
    english()
    const { user } = renderApp('/roadmap')
    const cyber = await screen.findByRole('region', { name: 'Cybersecurity' })
    expect(within(cyber).getByText('Authorized attack and defense.')).toBeInTheDocument()
    const branches = within(cyber).getByRole('list', { name: 'Optional branches' })
    const red = within(branches).getByText('Red Team').closest('li')!
    const blue = within(branches).getByText('Blue Team').closest('li')!
    expect(red).not.toBe(blue)
    expect(within(red).queryByText('Blue Team')).toBeNull()

    expect(within(screen.getByLabelText('Area')).getByRole('option', { name: 'All areas' })).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Area'), 'cyber')
    expect(screen.queryByRole('region', { name: 'Computer Science' })).toBeNull()
  })
})

describe('roadmap em inglês — conteúdo que caiu no pt-BR', () => {
  function untranslated() {
    english()
    server.use(http.get('/api/curriculum', () => HttpResponse.json({ ...roadmapMissingEn, areas: englishRoadmap.areas })))
  }

  it('lista: títulos de etapa e de tópico e o objetivo levam lang="pt-BR"', async () => {
    untranslated()
    renderApp('/roadmap')
    const link = await screen.findByRole('link', { name: 'Terminal e shell' })
    expect(link.closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
    expect(screen.getByText('Usar o shell.').closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
    expect(screen.getByText('Terminal e Git.').closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
    const stage = screen.getByRole('heading', { level: 3, name: /C e compilação/ })
    expect(within(stage).getByText(/C e compilação/).closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
  })

  it('trilha: título do tópico e da etapa levam lang="pt-BR"', async () => {
    untranslated()
    const { user } = renderApp('/roadmap')
    await user.click(await screen.findByRole('button', { name: 'Trail' }))
    const trail = screen.getByRole('list', { name: 'Core track trail' })
    expect(within(trail).getByText('Terminal e shell').closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
    expect(within(trail).getByText('C e compilação').closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
  })
})
