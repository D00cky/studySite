import { describe, expect, it } from 'vitest'
import { conceptPage, findTopic, languagesIndex, projectSummaries, roadmap, searchCourses, searchResources, topicPage } from './curriculum'

// O mock serve ?lang= como o CurriculumController: en mescla o overlay gerado pelo backend
// (mesmo translation, com fallback); entidades sem overlay vêm em pt-BR com status missing.
describe('currículo do mock por idioma', () => {
  it('pt-BR é a fonte', () => {
    const page = topicPage('terminal-shell', 'pt-BR')!
    expect(page.topic.title).toBe('Terminal e shell')
    expect(page.topic.translation).toEqual({ lang: 'pt-BR', status: 'source' })
    expect(roadmap('pt-BR').areas[0]!.translation).toEqual({ lang: 'pt-BR', status: 'source' })
  })

  // Os curadores acrescentam overlays o tempo todo: o teste confere a regra para todo tópico,
  // escolhendo dinamicamente um com overlay e (se ainda houver) um sem, nunca por id fixo.
  it('en usa o overlay (draft ou reviewed) e marca o resto como missing, com o texto pt-BR', () => {
    const enTopics = roadmap('en').topics
    const ptTitles = new Map(roadmap('pt-BR').topics.map((t) => [t.id, t.title]))
    const overlaid = enTopics.filter((t) => t.translation?.status !== 'missing')
    expect(overlaid.length, 'nenhum tópico com overlay en no conteúdo').toBeGreaterThan(0)

    for (const t of enTopics) {
      const page = topicPage(t.id, 'en')!
      expect(page.topic.translation).toEqual(t.translation)
      if (t.translation?.status === 'missing') {
        expect(t.translation).toEqual({ lang: 'en', status: 'missing' })
        expect(t.title).toBe(ptTitles.get(t.id))
      } else {
        expect(t.translation?.lang).toBe('en')
        expect(t.translation?.status).toMatch(/^(draft|reviewed)$/)
      }
      // A etapa da página segue o próprio overlay da etapa, não o do tópico.
      expect(page.stage.translation).toEqual(roadmap('en').stages.find((st) => st.id === page.stage.id)!.translation)
    }

    // Um tópico traduzido de fato troca o título (algum overlay muda o texto, não só o selo).
    expect(overlaid.some((t) => t.title !== ptTitles.get(t.id))).toBe(true)

    const withOverlay = overlaid[0]!
    expect(searchResources(new URLSearchParams({ topic: withOverlay.id }), 'en').every((r) => r.translation?.lang === 'en')).toBe(true)
    expect(projectSummaries('en').every((p) => p.translation?.lang === 'en')).toBe(true)
    expect(searchCourses(new URLSearchParams(), 'en')!.every((c) => c.translation?.lang === 'en')).toBe(true)
  })

  it('linguagens: trilhas, conceitos com availableIn e a página com as 5 colunas na ordem fixa', () => {
    const index = languagesIndex('pt-BR')
    expect(index.tracks.map((t) => t.id)).toEqual(['c', 'java', 'javascript', 'typescript', 'python'])
    const memory = index.concepts.find((c) => c.id === 'memory-aliasing')!
    expect(memory.topics.length).toBeGreaterThan(0)
    expect(memory.availableIn.length).toBeGreaterThan(0)

    const page = conceptPage('memory-aliasing', 'pt-BR')!
    expect(page.languages.map((l) => l.lang)).toEqual(['c', 'java', 'javascript', 'typescript', 'python'])
    const c = page.languages[0]!
    expect(c.fileName).toBe('main.c')
    expect(c.source).toContain('#include')
    expect(c.run).toBeTruthy()
    expect(page.topics[0]!.title).toBeTruthy()
    expect(conceptPage('memory-aliasing', 'en')!.translation?.status).toMatch(/^(draft|reviewed)$/)
    expect(conceptPage('nao-existe', 'pt-BR')).toBeUndefined()
  })

  it('resumo do conceito traz o motivo de cada linguagem não aplicável, no idioma pedido', () => {
    for (const lang of ['pt-BR', 'en'] as const) {
      for (const summary of languagesIndex(lang).concepts) {
        const columns = conceptPage(summary.id, lang)!.languages
        const expected = Object.fromEntries(
          columns.filter((col) => col.notApplicable).map((col) => [col.lang, col.notApplicable]),
        )
        expect(summary.notApplicable).toEqual(expected)
        expect(Object.keys(summary.notApplicable).filter((l) => summary.availableIn.includes(l as never))).toEqual([])
      }
    }
  })

  // Red e Blue Team são ramos irmãos e independentes. Regra sobre o conteúdo real: vale para os
  // ramos que existirem (o Red Team ainda está sendo escrito pelos curadores).
  it('ramos de time: nenhuma etapa nem tópico de um time depende do outro', () => {
    const { stages, topics } = roadmap('pt-BR')
    const teamOf = new Map(stages.map((st) => [st.id, st.team]))
    const teamStages = stages.filter((st) => st.team)
    expect(teamStages.length, 'nenhum ramo de time no conteúdo').toBeGreaterThan(0)
    for (const st of teamStages) {
      expect(st.kind).toBe('branch')
      expect(st.area).toBe('cyber')
      const crossing = (st.dependsOn ?? []).filter((dep) => teamOf.get(dep) && teamOf.get(dep) !== st.team)
      expect(crossing, `${st.id} depende do outro time`).toEqual([])
    }
    for (const t of topics.filter((t) => teamOf.get(t.stage))) {
      const crossing = t.prerequisites.filter((id) => {
        const other = teamOf.get(findTopic(id)!.stage)
        return other && other !== teamOf.get(t.stage)
      })
      expect(crossing, `${t.id} tem pré-requisito do outro time`).toEqual([])
    }
  })
})
