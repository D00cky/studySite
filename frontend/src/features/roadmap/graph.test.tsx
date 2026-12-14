import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyWorkspace } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { screenWidth } from '../../test/media'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

function setup(wide: boolean) {
  screenWidth(wide)
  server.use(...signedIn())
  server.use(
    http.get('/api/me/progress', () =>
      HttpResponse.json({ 'compilation-pipeline': { ...emptyWorkspace.progress, status: 'demonstrated', acceptedReviews: 1 } }),
    ),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

const NARROW = 'O grafo de dependências pede uma tela larga. No celular, a Trilha mostra o mesmo conteúdo.'

describe('grafo de dependências — tela estreita', () => {
  it('avisa que o grafo pede tela larga e oferece "Ver a Trilha", que volta à visão padrão', async () => {
    setup(false)
    const { user, router } = renderApp('/roadmap?visao=grafo')
    expect(await screen.findByText(NARROW)).toBeInTheDocument()
    // O grafo continua disponível (com rolagem horizontal).
    expect(screen.getByRole('group', { name: 'Grafo de dependências entre tópicos' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ver a Trilha' }))
    expect(router.state.location.search).toBe('')
    expect(screen.getByRole('button', { name: 'Trilha' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText(NARROW)).toBeNull()
  })

  it('em tela larga não há aviso', async () => {
    setup(true)
    renderApp('/roadmap?visao=grafo')
    await screen.findByRole('group', { name: 'Grafo de dependências entre tópicos' })
    expect(screen.queryByText(NARROW)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Ver a Trilha' })).toBeNull()
  })
})

describe('grafo de dependências — arestas sob demanda', () => {
  const node = (graph: HTMLElement, name: RegExp) => within(graph).getByRole('button', { name })

  it('sem seleção nenhum nó fica esmaecido; ao selecionar, os sem relação esmaecem e as arestas do nó se destacam', async () => {
    setup(true)
    const { user } = renderApp('/roadmap?visao=grafo')
    const graph = await screen.findByRole('group', { name: 'Grafo de dependências entre tópicos' })
    expect(graph.querySelectorAll('.is-dimmed')).toHaveLength(0)

    const pipeline = node(graph, /O pipeline de compilação/)
    pipeline.focus()
    await user.keyboard('{Enter}')
    // Relacionados: ele mesmo, o pré-requisito e quem ele libera.
    for (const name of [/O pipeline de compilação/, /Terminal e shell/, /Processos e syscalls/]) {
      expect(node(graph, name)).not.toHaveClass('is-dimmed')
    }
    for (const name of [/HTML semântico/, /IDOR em lab local/, /Triagem de logs/]) {
      expect(node(graph, name)).toHaveClass('is-dimmed')
    }
    expect(graph.querySelector('[data-edge="terminal-shell->compilation-pipeline"]')).toHaveClass('highlight')
    expect(graph.querySelector('[data-edge="compilation-pipeline->processes-syscalls"]')).toHaveClass('highlight')
    expect(graph.querySelector('[data-edge="terminal-shell->semantic-html-accessibility"]')).not.toHaveClass('highlight')
  })

  it('o foco do teclado também destaca as relações do nó focado', async () => {
    setup(true)
    const { user } = renderApp('/roadmap?visao=grafo')
    const graph = await screen.findByRole('group', { name: 'Grafo de dependências entre tópicos' })
    node(graph, /Terminal e shell/).focus()
    await user.keyboard('{ArrowRight}')
    expect(node(graph, /O pipeline de compilação/)).toHaveFocus()
    expect(node(graph, /HTML semântico/)).toHaveClass('is-dimmed')
    expect(node(graph, /Terminal e shell/)).not.toHaveClass('is-dimmed')
  })
})
