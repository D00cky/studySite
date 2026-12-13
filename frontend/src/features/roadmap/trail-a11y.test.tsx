import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Roadmap } from '../../api/types'
import { emptyWorkspace, roadmap } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { screenWidth } from '../../test/media'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

/** Etapa 3 com três tópicos, para conferir a ordem de Tab dentro da etapa. */
const withTopics: Roadmap = {
  ...roadmap,
  topics: [
    ...roadmap.topics,
    { id: 'linking', stage: 's03-c-compilation', title: 'Ligação e carga', status: 'authored', objective: 'Ligar objetos.', prerequisites: [], related: [] },
    { id: 'make-builds', stage: 's03-c-compilation', title: 'Builds com make', status: 'authored', objective: 'Automatizar o build.', prerequisites: [], related: [] },
  ],
}

function setup(wide: boolean) {
  screenWidth(wide)
  server.use(...signedIn())
  server.use(
    http.get('/api/curriculum', () => HttpResponse.json(withTopics)),
    http.get('/api/me/progress', () =>
      HttpResponse.json({ 'compilation-pipeline': { ...emptyWorkspace.progress, status: 'demonstrated', acceptedReviews: 1 } }),
    ),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

const topicsOf = (stage: string) => screen.queryByRole('list', { name: `Tópicos de ${stage}` })

describe('Trilha — estrutura acessível', () => {
  it('tem as regiões "Tronco comum" e "Ramos opcionais" nomeadas pelo h2, e cada etapa um h3 com "Etapa N:"', async () => {
    setup(true)
    renderApp('/roadmap')
    const core = await screen.findByRole('region', { name: 'Tronco comum' })
    expect(core).toHaveAttribute('aria-labelledby', within(core).getByRole('heading', { level: 2 }).id)
    const branches = screen.getByRole('region', { name: 'Ramos opcionais' })
    expect(branches).toHaveAttribute('aria-labelledby', within(branches).getByRole('heading', { level: 2 }).id)
    for (const h of within(core).getAllByRole('heading', { level: 3 })) expect(h.textContent).toMatch(/^Etapa \d+: /)
  })

  it('o botão de recolher tem aria-expanded e aria-controls apontando para a lista "Tópicos de X"', async () => {
    setup(true)
    renderApp('/roadmap')
    const toggle = await screen.findByRole('button', { name: 'Ocultar tópicos de C e compilação' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const list = topicsOf('C e compilação')!
    expect(toggle).toHaveAttribute('aria-controls', list.id)
  })

  it('Tab percorre toggle → tópicos na ordem do conteúdo → próxima etapa, e não entra em lista recolhida; Enter reabre', async () => {
    setup(true)
    const { user } = renderApp('/roadmap')
    const toggle = await screen.findByRole('button', { name: 'Ocultar tópicos de C e compilação' })
    toggle.focus()
    for (const name of [/O pipeline de compilação/, /Ligação e carga/, /Builds com make/, /^Ocultar tópicos de Sistemas operacionais$/]) {
      await user.tab()
      expect(document.activeElement).toHaveAccessibleName(name)
    }

    toggle.focus()
    await user.keyboard('{Enter}')
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveAccessibleName('Mostrar tópicos de C e compilação')
    expect(topicsOf('C e compilação')).toBeNull()
    await user.tab()
    expect(document.activeElement).toHaveAccessibleName('Ocultar tópicos de Sistemas operacionais')

    toggle.focus()
    await user.keyboard('{Enter}')
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(within(topicsOf('C e compilação')!).getAllByRole('button')).toHaveLength(3)
  })

  it('nenhum tabindex positivo na Trilha', async () => {
    setup(true)
    renderApp('/roadmap')
    await screen.findByRole('region', { name: 'Tronco comum' })
    const positive = [...document.querySelectorAll('.trail-wrap [tabindex]')].filter((el) => Number(el.getAttribute('tabindex')) > 0)
    expect(positive).toEqual([])
  })
})

describe('Trilha — recolhimento responsivo', () => {
  it('em tela estreita só a etapa atual começa aberta; as outras e os ramos mostram o cartão com "Mostrar tópicos"', async () => {
    setup(false)
    renderApp('/roadmap')
    expect(await screen.findByRole('list', { name: 'Tópicos de Ferramentas e execução' })).toBeInTheDocument()
    expect(topicsOf('C e compilação')).toBeNull()
    expect(topicsOf('Sistemas operacionais')).toBeNull()
    expect(topicsOf('Fundamentos de frontend')).toBeNull()
    const toggle = screen.getByRole('button', { name: 'Mostrar tópicos de C e compilação' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    // O cartão recolhido continua dizendo quanto falta.
    expect(toggle.closest('li')).toHaveTextContent('1/3 demonstrados')
  })

  it('em tela larga todas as etapas e ramos começam abertos', async () => {
    setup(true)
    renderApp('/roadmap')
    await screen.findByRole('region', { name: 'Tronco comum' })
    for (const stage of ['Ferramentas e execução', 'C e compilação', 'Sistemas operacionais', 'Fundamentos de frontend']) {
      expect(topicsOf(stage), stage).toBeInTheDocument()
    }
  })

  it('com busca ativa, as etapas com resultado abrem mesmo em tela estreita', async () => {
    setup(false)
    const { user } = renderApp('/roadmap')
    await user.type(await screen.findByLabelText('Buscar tópico'), 'make')
    expect(within(topicsOf('C e compilação')!).getByRole('button', { name: /Builds com make/ })).toBeInTheDocument()
  })
})

describe('Trilha — saltos internos', () => {
  it('"Ir para onde estou" aponta para a etapa atual; ao ativar, abre a etapa e move o foco para o h3', async () => {
    setup(false)
    const { user } = renderApp('/roadmap')
    const jump = await screen.findByRole('link', { name: 'Ir para onde estou' })
    expect(jump).toHaveAttribute('href', '#etapa-s01-tools')
    await user.click(screen.getByRole('button', { name: 'Ocultar tópicos de Ferramentas e execução' }))
    expect(topicsOf('Ferramentas e execução')).toBeNull()
    await user.click(jump)
    expect(topicsOf('Ferramentas e execução')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Etapa 1: Ferramentas e execução' })).toHaveFocus()
  })

  it('o link da etapa para o ramo abre o cartão do ramo e foca o título dele', async () => {
    setup(false)
    const { user } = renderApp('/roadmap')
    const fork = await screen.findByRole('link', { name: 'Ramo opcional: Fundamentos de frontend' })
    expect(fork).toHaveAttribute('href', '#ramo-b-frontend')
    await user.click(fork)
    expect(topicsOf('Fundamentos de frontend')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Fundamentos de frontend' })).toHaveFocus()
  })

  it('"Sai da etapa" leva de volta à etapa do tronco, aberta e com foco no título', async () => {
    setup(false)
    const { user } = renderApp('/roadmap')
    await user.click(await screen.findByRole('button', { name: 'Ocultar tópicos de Ferramentas e execução' }))
    const card = screen.getByRole('heading', { level: 3, name: 'Fundamentos de frontend' }).closest('li')!
    await user.click(within(card).getByRole('link', { name: 'Ferramentas e execução' }))
    expect(topicsOf('Ferramentas e execução')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Etapa 1: Ferramentas e execução' })).toHaveFocus()
  })
})
