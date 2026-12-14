import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyWorkspace, roadmap, roadmapMissingEn, topicPage } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { screenWidth } from '../../test/media'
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

// Estes testes descrevem a tela larga (≥ 56rem), onde a Trilha abre todas as etapas;
// o recolhimento em tela estreita está em trail-a11y.test.tsx.
afterEach(() => {
  vi.unstubAllGlobals()
})

function english() {
  screenWidth(true)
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
  it('trilha: regiões "Core trunk"/"Optional branches", "Next", "You are here" e filtros', async () => {
    english()
    const { user } = renderApp('/roadmap')
    expect(await screen.findByRole('heading', { level: 1, name: 'Roadmap' })).toBeInTheDocument()
    expect(screen.getByText('CS, software engineering and security')).toBeInTheDocument()
    const core = await screen.findByRole('region', { name: 'Core trunk' })
    const trail = within(core).getByRole('list', { name: 'Core track trail' })
    expect(within(trail).getByRole('heading', { level: 3, name: 'Stage 1: Ferramentas e execução' })).toBeInTheDocument()
    expect(await within(trail).findByRole('button', { name: /Terminal e shell.*Next/ })).toBeInTheDocument()
    expect(within(trail).getByText('You are here')).toBeInTheDocument()
    expect(within(trail).getAllByText(/1\/1 demonstrated/).length).toBeGreaterThan(0)
    expect(within(trail).getByRole('button', { name: /Processos e syscalls.*planned lesson/ })).toBeInTheDocument()
    expect(within(trail).getByRole('list', { name: 'Topics in C e compilação' })).toBeInTheDocument()
    expect(within(trail).getByRole('link', { name: 'Optional branch: Fundamentos de frontend' })).toBeInTheDocument()

    const branches = screen.getByRole('region', { name: 'Optional branches' })
    expect(within(branches).getByText(/Leaves from stage 1:/)).toHaveTextContent('Leaves from stage 1: Ferramentas e execução')

    const legend = screen.getByRole('list', { name: 'Legend' })
    expect(within(legend).getByText('Has evidence')).toBeInTheDocument()
    expect(legend.closest('details')!.querySelector('summary')).toHaveTextContent('How to read the trail')

    const search = screen.getByLabelText('Search topics')
    expect(search).toHaveAttribute('placeholder', 'e.g. pointers')
    await user.type(search, 'compilacao')
    expect(screen.getByRole('status')).toHaveTextContent('1 topic found')
    const view = screen.getByRole('group', { name: 'View' })
    expect(within(view).getAllByRole('button').map((b) => b.textContent)).toEqual(['Trail', 'Dependencies'])
    expect(within(screen.getByRole('group', { name: 'Area' })).getByRole('button', { name: 'All' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('trilha e painel lateral', async () => {
    english()
    const { user } = renderApp('/roadmap')
    expect(await screen.findByRole('button', { name: 'Trail' })).toHaveAttribute('aria-pressed', 'true')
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
  it('Red Team e Blue Team são cartões separados e o filtro "Area" é um grupo de botões', async () => {
    english()
    const { user } = renderApp('/roadmap')
    const branches = within(await screen.findByRole('region', { name: 'Optional branches' })).getByRole('list', {
      name: 'Optional branches',
    })
    const red = within(branches).getByText('Red Team').closest('li')!
    const blue = within(branches).getByText('Blue Team').closest('li')!
    expect(red).not.toBe(blue)
    expect(within(red).queryByText('Blue Team')).toBeNull()

    const area = screen.getByRole('group', { name: 'Area' })
    await user.click(within(area).getByRole('button', { name: 'Cybersecurity' }))
    expect(within(area).getByRole('button', { name: 'Cybersecurity' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('heading', { level: 3, name: /Ferramentas e execução/ })).toBeNull()
  })
})

describe('roadmap em inglês — conteúdo que caiu no pt-BR', () => {
  function untranslated() {
    english()
    server.use(http.get('/api/curriculum', () => HttpResponse.json({ ...roadmapMissingEn, areas: englishRoadmap.areas })))
  }

  it('trilha: título do tópico e da etapa levam lang="pt-BR"', async () => {
    untranslated()
    renderApp('/roadmap')
    const trail = await screen.findByRole('list', { name: 'Core track trail' })
    expect(within(trail).getByText('Terminal e shell').closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
    const stage = within(trail).getByRole('heading', { level: 3, name: /C e compilação/ })
    expect(within(stage).getByText('C e compilação').closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
  })

  it('trilha: o resumo da etapa leva lang="pt-BR" quando caiu no fallback', async () => {
    untranslated()
    renderApp('/roadmap')
    const trail = await screen.findByRole('list', { name: 'Core track trail' })
    expect(within(trail).getByText('Terminal e Git.').closest('[lang]')).toHaveAttribute('lang', 'pt-BR')
  })
})
