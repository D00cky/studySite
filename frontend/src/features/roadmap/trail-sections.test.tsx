import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Roadmap, Stage, TopicPage, TopicSummary } from '../../api/types'
import { emptyWorkspace, roadmap, topicPage } from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { screenWidth } from '../../test/media'
import { renderApp, renderIn } from '../../test/render'
import { server } from '../../test/server'
import { RoadmapTrail } from './RoadmapTrail'

// Red Team com seções nomeadas (como no conteúdo); Blue Team sem seções, como era antes.
const redSections: Stage['sections'] = [
  {
    id: 'red-fundamentos',
    title: 'Fundamentos e lab',
    summary: 'Escopo, autorização e o lab local.',
  },
  {
    id: 'red-recon',
    title: 'Recon e enumeração',
    summary: 'Mapear o alvo antes de atacar.',
  },
  {
    id: 'red-web',
    title: 'Web',
    summary: 'Falhas clássicas de aplicação web.',
  },
]

const red = (id: string, title: string, section: string): TopicSummary => ({
  id,
  stage: 'b-red-team',
  section,
  title,
  status: 'authored',
  objective: `${title}.`,
  prerequisites: [],
  related: [],
})

const withSections: Roadmap = {
  ...roadmap,
  stages: roadmap.stages.map((s) => (s.id === 'b-red-team' ? { ...s, sections: redSections } : s)),
  topics: [
    ...roadmap.topics.filter((t) => t.stage !== 'b-red-team'),
    red('scope-rules', 'Escopo e regras do lab', 'red-fundamentos'),
    red('port-scan', 'Varredura de portas', 'red-recon'),
    red('idor-local-lab', 'IDOR em lab local', 'red-web'),
    red('xss-local-lab', 'XSS em lab local', 'red-web'),
  ],
}

function setup() {
  screenWidth(true)
  server.use(...signedIn())
  server.use(
    http.get('/api/curriculum', () => HttpResponse.json(withSections)),
    http.get('/api/me/progress', () =>
      HttpResponse.json({
        'idor-local-lab': {
          ...emptyWorkspace.progress,
          status: 'demonstrated',
          acceptedReviews: 1,
        },
      }),
    ),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

const redCard = async () => (await screen.findByRole('heading', { level: 3, name: 'Ataque autorizado' })).closest('li')!
const blueCard = () => screen.getByRole('heading', { level: 3, name: 'Detecção e resposta' }).closest('li')!

describe('Trilha — seções nomeadas dos ramos', () => {
  it('o cartão do Red Team mostra as seções na ordem, cada uma com h4, resumo, "X/Y demonstrados" e seus tópicos', async () => {
    setup()
    renderApp('/roadmap')
    const card = await redCard()
    const headings = within(card).getAllByRole('heading', { level: 4 })
    expect(headings.map((h) => h.textContent)).toEqual(['Fundamentos e lab', 'Recon e enumeração', 'Web'])

    const web = within(card).getByRole('list', { name: 'Tópicos de Web' })
    expect(
      within(web)
        .getAllByRole('button')
        .map((b) => b.querySelector('.trail-topic-title')!.textContent),
    ).toEqual(['IDOR em lab local', 'XSS em lab local'])
    const recon = within(card).getByRole('list', {
      name: 'Tópicos de Recon e enumeração',
    })
    expect(within(recon).getByRole('button', { name: /Varredura de portas/ })).toBeInTheDocument()

    const webSection = headings[2]!.closest('li')!
    expect(within(webSection).getByText('Falhas clássicas de aplicação web.')).toBeInTheDocument()
    expect(within(webSection).getByText('1/2 demonstrados')).toBeInTheDocument()
    expect(within(headings[1]!.closest('li')!).getByText('0/1 demonstrados')).toBeInTheDocument()
  })

  it('o botão de recolher controla a lista de seções e a esconde inteira', async () => {
    setup()
    const { user } = renderApp('/roadmap')
    const card = await redCard()
    const toggle = within(card).getByRole('button', {
      name: 'Ocultar tópicos de Ataque autorizado',
    })
    const sections = within(card).getByRole('list', {
      name: 'Seções de Ataque autorizado',
    })
    expect(toggle).toHaveAttribute('aria-controls', sections.id)
    await user.click(toggle)
    expect(within(card).queryByRole('list', { name: 'Seções de Ataque autorizado' })).toBeNull()
    expect(within(card).queryByRole('heading', { level: 4 })).toBeNull()
  })

  it('ramo sem seções continua com uma lista só, sem cabeçalhos de seção', async () => {
    setup()
    renderApp('/roadmap')
    await redCard()
    const card = blueCard()
    expect(within(card).queryByRole('heading', { level: 4 })).toBeNull()
    expect(
      within(card).getByRole('list', {
        name: 'Tópicos de Detecção e resposta',
      }),
    ).toBeInTheDocument()
  })

  it('com busca ativa, seções sem resultado somem', async () => {
    setup()
    const { user } = renderApp('/roadmap')
    await redCard()
    await user.type(screen.getByLabelText('Buscar tópico'), 'lab local')
    const card = await redCard()
    expect(
      within(card)
        .getAllByRole('heading', { level: 4 })
        .map((h) => h.textContent),
    ).toEqual(['Web'])
    expect(within(card).queryByRole('heading', { name: 'Recon e enumeração' })).toBeNull()
    expect(within(card).getByRole('button', { name: /XSS em lab local/ })).toBeInTheDocument()
  })

  it('o painel do tópico diz a seção ("Seção: Web")', async () => {
    setup()
    const page: TopicPage = {
      ...topicPage,
      topic: {
        ...topicPage.topic,
        id: 'idor-local-lab',
        stage: 'b-red-team',
        section: 'red-web',
        title: 'IDOR em lab local',
      },
      stage: withSections.stages.find((s) => s.id === 'b-red-team')!,
    }
    server.use(http.get('/api/curriculum/topics/idor-local-lab', () => HttpResponse.json(page)))
    const { user } = renderApp('/roadmap')
    await user.click(await screen.findByRole('button', { name: /IDOR em lab local/ }))
    const panel = await screen.findByRole('dialog', {
      name: 'IDOR em lab local',
    })
    expect(await within(panel).findByText(/^Seção:/)).toHaveTextContent('Seção: Web')
  })
})

describe('Trilha — seções em inglês', () => {
  it('título de seção que caiu no pt-BR leva lang="pt-BR"; o traduzido não', () => {
    screenWidth(true)
    const stage: Stage = {
      ...withSections.stages.find((s) => s.id === 'b-red-team')!,
      title: 'Authorized offense',
      sections: [
        {
          id: 'red-fundamentos',
          title: 'Foundations and lab',
          summary: 'Scope, authorization and the local lab.',
        },
        {
          id: 'red-recon',
          title: 'Recon e enumeração',
          summary: 'Mapear o alvo antes de atacar.',
        },
        {
          id: 'red-web',
          title: 'Web',
          summary: 'Classic web application flaws.',
        },
      ],
      translation: {
        lang: 'en',
        status: 'draft',
        fallback: ['sections[red-recon].title', 'sections[red-recon].summary'],
      },
    }
    renderIn(
      'en',
      <QueryClientProvider client={new QueryClient()}>
        <RoadmapTrail
          areas={roadmap.areas}
          stages={[stage]}
          topics={withSections.topics.filter((t) => t.stage === 'b-red-team')}
          progress={{}}
          searching={false}
          selectedId={null}
          onSelect={() => {}}
        />
      </QueryClientProvider>,
    )
    expect(screen.getByRole('list', { name: 'Sections of Authorized offense' })).toBeInTheDocument()
    const recon = screen.getByRole('heading', {
      level: 4,
      name: 'Recon e enumeração',
    })
    expect(recon).toHaveAttribute('lang', 'pt-BR')
    expect(screen.getByText('Mapear o alvo antes de atacar.')).toHaveAttribute('lang', 'pt-BR')
    expect(screen.getByRole('heading', { level: 4, name: 'Foundations and lab' })).not.toHaveAttribute('lang')
    expect(within(recon.closest('li')!).getByText('0/1 demonstrated')).toBeInTheDocument()
  })
})
