import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Course } from '../api/types'
import { renderApp } from '../test/render'
import { server } from '../test/server'
import { roadmap } from './curriculum'
import { mockHandlers } from './handlers'
import { createMockState, pickScenario, type ScenarioId } from './scenarios'

// O modo mock precisa cobrir todas as requisições das páginas principais: o servidor de
// teste roda com onUnhandledFrame: 'error', então um handler faltando vira erro na tela.
const WAIT = { timeout: 4000 }
const PAGES = ['/', '/roadmap', '/topicos/compilation-pipeline', '/progresso', '/time', '/registro', '/linguagens', '/linguagens/python', '/linguagens/conceitos/memory-aliasing']

async function visit(scenario: ScenarioId, path: string) {
  server.use(...mockHandlers(createMockState(scenario)))
  const { router } = renderApp(path)
  await waitFor(() => expect(router.state.location.pathname).toBe(path))
  await screen.findByRole('heading', { level: 1 }, WAIT)
  // Espera os esqueletos sumirem: só então todas as queries da página responderam.
  await waitFor(() => expect(screen.queryAllByRole('status', { name: 'Carregando…' })).toHaveLength(0), WAIT)
  return router
}

describe.each<ScenarioId>(['meio', 'vazio'])('modo mock, cenário %s', (scenario) => {
  it.each(PAGES)('%s carrega sem erro e sem request sem handler', async (path) => {
    await visit(scenario, path)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /página não encontrada/i })).not.toBeInTheDocument()
  })
})

describe('dados dos cenários', () => {
  it('meio tem grupo com 2 membros', async () => {
    await visit('meio', '/time')
    const members = await screen.findByRole('region', { name: 'Membros' })
    expect(within(members).getAllByRole('listitem')).toHaveLength(2)
  })

  it('meio: etapa 1 demonstrada e etapa 3 iniciada, sem nada demonstrado nela', async () => {
    await visit('meio', '/progresso')
    const s01 = await screen.findByRole('progressbar', { name: 'Ferramentas e execução: tópicos demonstrados' })
    // "iniciados" conta só os começados ainda sem demonstração (o texto visível da etapa diz o mesmo).
    expect(s01).toHaveAttribute('aria-valuetext', '4 de 4 demonstrados, 0 iniciados sem demonstração')
    const s03 = screen.getByRole('progressbar', { name: 'C e compilação: tópicos demonstrados' })
    expect(s03.getAttribute('aria-valuetext')).toMatch(/^0 de 5 demonstrados, [1-5] iniciados sem demonstração$/)
  })

  it('vazio não tem grupo: a página do time oferece criar ou entrar', async () => {
    await visit('vazio', '/time')
    expect(await screen.findByRole('button', { name: /criar/i })).toBeInTheDocument()
  })

  it('avançado tem as etapas 1 a 6 demonstradas', async () => {
    await visit('avancado', '/progresso')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    const bars = await screen.findAllByRole('progressbar', { name: /tópicos demonstrados$/ })
    const full = bars.filter((b) => b.getAttribute('aria-valuenow') === b.getAttribute('aria-valuemax'))
    expect(full).toHaveLength(6)
  })
})

describe('painel pessoal derivado do estado do cenário', () => {
  const texts = (list: HTMLElement) => within(list).getAllByRole('listitem').map((li) => li.textContent?.replace(/\s+/g, ' '))

  it('meio: o que avançou mostra as mudanças de status da semana e os recursos abertos sem virar domínio', async () => {
    await visit('meio', '/')
    const adv = screen.getByRole('region', { name: 'O que avançou' })
    const changes = await within(adv).findByRole('list', { name: 'Mudanças de status' }, WAIT)
    expect(texts(changes)).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/O pipeline de compilação.*Não iniciado.*para.*Praticando/),
        expect.stringMatching(/Tipos, variáveis e funções em C.*Praticando.*para.*Com evidência/),
      ]),
    )
    const records = within(adv).getByRole('list', { name: 'Registros' })
    expect(texts(records)).toEqual(expect.arrayContaining([expect.stringMatching(/recursos? abertos?.*não como domínio/)]))
  })

  it('meio: o que falta lista os tópicos praticados sem autoavaliação', async () => {
    await visit('meio', '/')
    const gap = screen.getByRole('region', { name: 'O que falta' })
    expect(await within(gap).findByRole('link', { name: 'Fazer autoavaliação: O pipeline de compilação' }, WAIT)).toHaveAttribute(
      'href',
      '/topicos/compilation-pipeline',
    )
  })

  it('vazio: nada registrado e nenhum tópico aberto', async () => {
    await visit('vazio', '/')
    const adv = screen.getByRole('region', { name: 'O que avançou' })
    expect(await within(adv).findByText(/Nada registrado nos últimos sete dias/, {}, WAIT)).toBeInTheDocument()
    const gap = screen.getByRole('region', { name: 'O que falta' })
    expect(within(gap).getByText('Você ainda não abriu nenhum tópico.')).toBeInTheDocument()
    expect(within(gap).queryByText(/Nenhuma lacuna/)).not.toBeInTheDocument()
  })

  it('avançado: está na etapa 7 de 16', async () => {
    await visit('avancado', '/')
    const where = screen.getByRole('region', { name: 'Onde você está' })
    expect(await within(where).findByText(/Etapa 7 de 16/, {}, WAIT)).toBeInTheDocument()
  })

  it('cursos: filtra por etapa e por tópico, e id desconhecido dá 400', async () => {
    server.use(...mockHandlers(createMockState('meio')))
    const get = (q: string) => fetch(new URL(`/api/curriculum/courses${q}`, window.location.origin))
    const all = (await (await get('')).json()) as Course[]
    expect(all.length).toBeGreaterThan(0)
    const stage = all[0]!.stages[0]!
    const byStage = (await (await get(`?stage=${stage}`)).json()) as Course[]
    expect(byStage.length).toBeGreaterThan(0)
    expect(byStage.every((c) => c.stages.includes(stage))).toBe(true)
    expect((await get('?topic=nao-existe')).status).toBe(400)
  })
})

describe('escolha do cenário', () => {
  it('lê ?cenario= e salva no localStorage; sem parâmetro usa o salvo; padrão é meio', () => {
    localStorage.clear()
    expect(pickScenario('', localStorage)).toBe('meio')
    expect(pickScenario('?cenario=vazio', localStorage)).toBe('vazio')
    expect(localStorage.getItem('studysite.mock.cenario')).toBe('vazio')
    expect(pickScenario('', localStorage)).toBe('vazio')
    expect(pickScenario('?cenario=inexistente', localStorage)).toBe('vazio')
    expect(pickScenario('?cenario=avancado', localStorage)).toBe('avancado')
  })
})

describe('mutações em memória', () => {
  it('vazio: entrar com o código de convite coloca a conta no grupo', async () => {
    server.use(...mockHandlers(createMockState('vazio')))
    const { user } = renderApp('/time')
    await user.type(await screen.findByLabelText(/código/i, {}, WAIT), 'FUNDAMENTOS-2026')
    await user.click(screen.getByRole('button', { name: /entrar/i }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Time: Fundamentos' }, WAIT)).toBeInTheDocument()
  })
})

describe('ramos de time no conteúdo real', () => {
  // Sem id fixo: confere todo ramo com team que o conteúdo tiver (Blue já existe, Red em escrita).
  it('cada ramo Red/Blue é um cartão próprio em "Ramos opcionais", com a tag do time e sem link para o outro time', async () => {
    const teamStages = roadmap('pt-BR').stages.filter((st) => st.team)
    expect(teamStages.length).toBeGreaterThan(0)
    await visit('meio', '/roadmap')
    const region = await screen.findByRole('region', { name: 'Ramos opcionais' }, WAIT)
    const branches = within(region).getByRole('list', { name: 'Ramos opcionais' })
    for (const team of ['red', 'blue'] as const) {
      const expected = teamStages.filter((st) => st.team === team).length
      const label = team === 'red' ? 'Red Team' : 'Blue Team'
      expect(within(branches).queryAllByText(label, { selector: '.tag' })).toHaveLength(expected)
    }
    for (const stage of teamStages) {
      const card = branches.querySelector<HTMLElement>(`#ramo-${stage.id}`)
      expect(card, stage.id).not.toBeNull()
      expect(within(card!).getByText(stage.team === 'red' ? 'Red Team' : 'Blue Team', { selector: '.tag' })).toBeInTheDocument()
      // Ramos independentes: nenhum cartão aponta para um ramo do outro time.
      for (const other of teamStages.filter((o) => o.team !== stage.team)) {
        expect(card!.querySelector(`a[href="#ramo-${other.id}"]`), `${stage.id} → ${other.id}`).toBeNull()
      }
    }
  })
})
