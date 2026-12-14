import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ConceptPage, LanguagesIndex, TopicProgress, TopicSummary, Translation } from '../../api/types'
import * as f from '../../test/fixtures'
import { signedIn } from '../../test/handlers'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

const source = { lang: 'pt-BR' as const, status: 'source' as const }

const pointers: TopicSummary = {
  id: 'pointers', stage: 's04-memory-runtime', title: 'Ponteiros', status: 'authored',
  objective: 'Entender endereços.', prerequisites: [], related: [], translation: source,
}

const index: LanguagesIndex = {
  tracks: [
    { id: 'c', title: 'C', toolchain: 'C17 com gcc ou clang (`cc -std=c17`).', concepts: ['memory-aliasing', 'errors'], translation: source },
    { id: 'java', title: 'Java', toolchain: 'JDK 25.', concepts: ['memory-aliasing', 'errors'], translation: source },
    { id: 'javascript', title: 'JavaScript', toolchain: 'Node.js 24.', concepts: ['memory-aliasing', 'errors'], translation: source },
    { id: 'typescript', title: 'TypeScript', toolchain: 'Node.js 24 remove os tipos.', concepts: ['memory-aliasing'], translation: source },
    { id: 'python', title: 'Python', toolchain: 'CPython 3.14 (`python3 main.py`).', concepts: ['errors', 'memory-aliasing'], translation: source },
  ],
  concepts: [
    { id: 'errors', title: 'Erros: códigos de retorno, exceções e Result', topics: ['pointers'], availableIn: ['c', 'java', 'javascript', 'python'], notApplicable: { typescript: 'TypeScript herda o modelo de JavaScript.' }, translation: source },
    { id: 'memory-aliasing', title: 'Memória e alias', topics: ['pointers'], availableIn: ['c', 'java', 'javascript', 'typescript', 'python'], notApplicable: {}, translation: source },
  ],
}

const concept: ConceptPage = {
  id: 'memory-aliasing',
  title: 'Memória e alias',
  mechanism: 'Copiar a variável copia o **endereço**, não o objeto.',
  topics: [pointers],
  compareQuestions: ['O que é duplicado ao copiar uma struct em C?'],
  languages: [
    {
      lang: 'c', semantics: 'Toda atribuição copia bytes.', pitfall: 'Devolver o endereço de uma variável local.',
      example: 'examples/memory-aliasing/c/main.c', fileName: 'main.c',
      source: '#include <stdio.h>\nint main(void) { puts("v[0] = 0"); }\n',
      run: 'cc -std=c17 -Wall -Wextra -o /tmp/main main.c && /tmp/main', expectedOutput: 'v[0] = 0\n',
    },
    {
      lang: 'java', semantics: 'Java passa a referência por valor.', pitfall: 'Expor a lista interna.',
      example: 'examples/memory-aliasing/java/Main.java', fileName: 'Main.java',
      source: 'class Main { public static void main(String[] a) { System.out.println("n = 1"); } }\n',
      run: 'java Main.java', expectedOutput: 'n = 1\n',
    },
    {
      lang: 'javascript', semantics: 'Call by sharing.', pitfall: 'Spread raso.',
      example: 'examples/memory-aliasing/javascript/main.js', fileName: 'main.js',
      source: 'console.log("x")\n', run: 'node main.js', expectedOutput: 'x\n',
    },
    { lang: 'typescript', notApplicable: 'O TypeScript não muda o modelo de memória do JavaScript.' },
    {
      lang: 'python', semantics: 'Nomes apontam para objetos.', pitfall: 'Lista como valor padrão de parâmetro.',
      example: 'examples/memory-aliasing/python/main.py', fileName: 'main.py',
      source: 'a = [1]\nb = a\nb.append(2)\nprint(a)\n', run: 'python3 main.py', expectedOutput: '[1, 2]\n',
    },
  ],
  translation: source,
}

function setup(page: ConceptPage = concept, locale: 'pt-BR' | 'en' = 'pt-BR') {
  const asked: string[] = []
  server.use(...signedIn({ locale }))
  server.use(
    http.get('/api/curriculum/languages', ({ request }) => {
      asked.push(`index:${new URL(request.url).searchParams.get('lang')}`)
      return HttpResponse.json(index)
    }),
    http.get('/api/curriculum/languages/memory-aliasing', ({ request }) => {
      asked.push(`concept:${new URL(request.url).searchParams.get('lang')}`)
      return HttpResponse.json(page)
    }),
    http.get('/api/curriculum/languages/nao-existe', () => HttpResponse.json({ status: 404, detail: 'Conceito não encontrado.' }, { status: 404 })),
  )
  return asked
}

describe('página do conceito: comparação lado a lado', () => {
  it('comparar memória em C e Python mostra os dois exemplos lado a lado, a saída esperada, o comando para rodar localmente e o link para o tópico', async () => {
    setup()
    renderApp('/linguagens/conceitos/memory-aliasing')
    expect(await screen.findByRole('heading', { level: 1, name: 'Memória e alias' })).toBeInTheDocument()
    expect(screen.getByText('endereço', { selector: 'strong' })).toBeInTheDocument()

    const compare = screen.getByRole('region', { name: 'Comparação' })
    // Colunas são as seções; os blocos de código dentro delas também são regiões (roláveis).
    const columns = within(compare).getAllByRole('region').filter((r) => r.tagName === 'SECTION')
    expect(columns).toHaveLength(2)
    const c = within(compare).getByRole('region', { name: 'C' })
    const python = within(compare).getByRole('region', { name: 'Python' })
    expect(c.compareDocumentPosition(python) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    // Cada coluna: semântica, armadilha, código com nome acessível, comando para rodar e saída esperada.
    expect(within(c).getByText('Toda atribuição copia bytes.')).toBeInTheDocument()
    expect(within(c).getByText('Devolver o endereço de uma variável local.')).toBeInTheDocument()
    const code = within(c).getByRole('figure', { name: 'Código em C: main.c' })
    expect(code).toHaveTextContent('#include <stdio.h>')
    expect(code.querySelector('code.language-c')).not.toBeNull()
    expect(within(c).getByText('cc -std=c17 -Wall -Wextra -o /tmp/main main.c && /tmp/main')).toBeInTheDocument()
    expect(within(c).getByRole('button', { name: 'Copiar o comando para rodar em C' })).toBeInTheDocument()
    expect(within(c).getByRole('figure', { name: 'Saída esperada em C' })).toHaveTextContent('v[0] = 0')

    expect(within(python).getByRole('figure', { name: 'Código em Python: main.py' })).toHaveTextContent('b.append(2)')
    expect(within(python).getByText('python3 main.py')).toBeInTheDocument()
    expect(within(python).getByRole('figure', { name: 'Saída esperada em Python' })).toHaveTextContent('[1, 2]')

    // Progresso continua por tópico; os exemplos rodam na máquina da pessoa.
    const practice = screen.getByRole('region', { name: 'Registrar a prática' })
    expect(within(practice).getByText(/Registrar a prática em:/)).toBeInTheDocument()
    expect(within(practice).getByRole('link', { name: 'Ponteiros' })).toHaveAttribute('href', '/topicos/pointers')
    expect(screen.getByText(/rodam na sua máquina/)).toBeInTheDocument()

    expect(screen.getByRole('region', { name: 'Perguntas para comparar' })).toHaveTextContent('O que é duplicado ao copiar uma struct em C?')
  })

  it('o seletor tem rótulo, lê ?comparar= e troca as linguagens na URL', async () => {
    setup()
    const { user, router } = renderApp('/linguagens/conceitos/memory-aliasing?comparar=java,javascript')
    const picker = await screen.findByRole('group', { name: 'Linguagens comparadas' })
    const first = within(picker).getByRole('combobox', { name: 'Primeira linguagem' })
    const second = within(picker).getByRole('combobox', { name: 'Segunda linguagem' })
    expect(first).toHaveDisplayValue('Java')
    expect(second).toHaveDisplayValue('JavaScript')
    const compare = screen.getByRole('region', { name: 'Comparação' })
    expect(within(compare).getByRole('region', { name: 'Java' })).toBeInTheDocument()

    await user.selectOptions(second, 'Python')
    await waitFor(() => expect(router.state.location.search).toBe('?comparar=java%2Cpython'))
    expect(within(compare).getByRole('region', { name: 'Python' })).toBeInTheDocument()
    expect(within(compare).queryByRole('region', { name: 'JavaScript' })).not.toBeInTheDocument()
    // A linguagem já escolhida na outra coluna não aparece duas vezes.
    expect(within(first).getByRole('option', { name: 'Python' })).toBeDisabled()
  })

  it('linguagem não aplicável aparece com o motivo, em texto', async () => {
    setup()
    renderApp('/linguagens/conceitos/memory-aliasing?comparar=c,typescript')
    const ts = await screen.findByRole('region', { name: 'TypeScript' })
    expect(within(ts).getByText('Não se aplica')).toBeInTheDocument()
    expect(within(ts).getByText('O TypeScript não muda o modelo de memória do JavaScript.')).toBeInTheDocument()
    expect(within(ts).queryByRole('figure')).not.toBeInTheDocument()
  })

  it('o código do exemplo é sempre texto: crases e HTML no arquivo não escapam do bloco', async () => {
    const tricky = 'const md = `\n```\n<img src=x onerror=alert(1)>\n```\n`\nconsole.log("**fim**", md)\n'
    setup({
      ...concept,
      languages: concept.languages.map((l) => (l.lang === 'javascript' ? { ...l, source: tricky } : l)),
    })
    renderApp('/linguagens/conceitos/memory-aliasing?comparar=c,javascript')
    const js = await screen.findByRole('region', { name: 'JavaScript' })
    const code = within(js).getByRole('figure', { name: 'Código em JavaScript: main.js' })
    const blocks = code.querySelectorAll('pre code')
    expect(blocks).toHaveLength(1)
    expect(blocks[0].textContent?.trimEnd()).toBe(tricky.trimEnd())
    expect(code.querySelector('img')).toBeNull()
    expect(code.querySelector('strong')).toBeNull()
  })

  it('conceito inexistente mostra o erro e o caminho de volta', async () => {
    setup()
    renderApp('/linguagens/conceitos/nao-existe')
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voltar para Linguagens' })).toHaveAttribute('href', '/linguagens')
  })
})

describe('matriz de conceitos e trilhas', () => {
  it('a matriz cruza conceito e linguagem, com texto em cada célula e links para as trilhas', async () => {
    setup()
    renderApp('/linguagens')
    expect(await screen.findByRole('heading', { level: 1, name: 'Linguagens' })).toBeInTheDocument()
    const table = await screen.findByRole('table', { name: 'Conceitos por linguagem' })
    const headers = within(table).getAllByRole('columnheader').map((h) => h.textContent)
    expect(headers).toEqual(['Conceito', 'C', 'Java', 'JavaScript', 'TypeScript', 'Python'])
    expect(within(table).getByRole('link', { name: 'Python' })).toHaveAttribute('href', '/linguagens/python')

    const errors = within(table).getByRole('row', { name: /Erros/ })
    expect(within(errors).getByRole('link', { name: 'Erros: códigos de retorno, exceções e Result' })).toHaveAttribute(
      'href',
      '/linguagens/conceitos/errors',
    )
    // Célula curta (✓ ou —), mas o nome acessível diz o que é: exemplo em qual linguagem, ou não se aplica.
    const cells = within(errors).getAllByRole('cell')
    expect(cells).toHaveLength(5)
    const inC = within(cells[0]!).getByRole('link', { name: 'Exemplo em C: Erros: códigos de retorno, exceções e Result' })
    expect(inC).toHaveTextContent('✓')
    expect(inC).toHaveAttribute('href', '/linguagens/conceitos/errors?comparar=c,python')
    expect(within(cells[3]!).queryByRole('link')).not.toBeInTheDocument()
    expect(within(cells[3]!).getByText('—')).toHaveAttribute('aria-hidden', 'true')
    // O motivo do "não se aplica" entra no nome da célula, no title (hover) e numa nota visível abaixo da tabela.
    const reason = 'TypeScript herda o modelo de JavaScript.'
    expect(within(errors).getByRole('cell', { name: `Não se aplica em TypeScript: ${reason}` })).toBe(cells[3])
    expect(within(cells[3]!).getByText('—').parentElement).toHaveAttribute('title', reason)
    expect(screen.getByText(/✓ exemplo para rodar/)).toBeInTheDocument()
    const notes = screen.getByRole('list', { name: 'Onde não se aplica' })
    const note = within(notes).getByRole('listitem')
    expect(note).toHaveTextContent('Erros: códigos de retorno, exceções e Result')
    expect(note).toHaveTextContent(`TypeScript: ${reason}`)

    const tracks = screen.getByRole('region', { name: 'Trilhas por linguagem' })
    expect(within(tracks).getByRole('link', { name: /C/ })).toHaveAttribute('href', '/linguagens/c')
  })

  it('a trilha mostra a ordem dos conceitos e a nota de toolchain', async () => {
    setup()
    renderApp('/linguagens/python')
    expect(await screen.findByRole('heading', { level: 1, name: 'Python' })).toBeInTheDocument()
    expect(screen.getByText('python3 main.py', { selector: 'code' })).toBeInTheDocument()
    const order = screen.getByRole('list', { name: 'Ordem sugerida' })
    expect(within(order).getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Erros: códigos de retorno, exceções e Result',
      'Memória e alias',
    ])
    expect(within(order).getByRole('link', { name: 'Memória e alias' })).toHaveAttribute(
      'href',
      '/linguagens/conceitos/memory-aliasing?comparar=python,c',
    )
  })

  it('linguagem desconhecida mostra estado vazio com o caminho de volta', async () => {
    setup()
    renderApp('/linguagens/cobol')
    expect(await screen.findByText('Linguagem não encontrada')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver todas as linguagens' })).toHaveAttribute('href', '/linguagens')
  })

  it('a navegação principal e a paleta levam às linguagens', async () => {
    setup()
    server.use(http.get('/api/me/study-sessions', () => HttpResponse.json([])))
    const { user, router } = renderApp('/')
    const nav = await screen.findByRole('navigation', { name: 'Principal' })
    expect(within(nav).getByRole('link', { name: 'Linguagens' })).toHaveAttribute('href', '/linguagens')

    await screen.findByRole('heading', { name: 'Continue de onde parou' })
    await user.keyboard('{Control>}k{/Control}')
    const dialog = screen.getByRole('dialog', { name: 'Buscar no site' })
    await user.type(within(dialog).getByRole('combobox'), 'alias')
    const option = await within(dialog).findByRole('option', { name: /Conceito.*Memória e alias/ })
    await user.click(option)
    await waitFor(() => expect(router.state.location.pathname).toBe('/linguagens/conceitos/memory-aliasing'))
  })
})

describe('languages in English', () => {
  it('asks with lang=en, shows the draft badge and marks fallback columns pt-BR', async () => {
    const asked = setup(
      {
        ...concept,
        title: 'Memory and aliasing',
        languages: concept.languages.map((l) => (l.lang === 'c' ? { ...l, semantics: 'Every assignment copies bytes.' } : l)),
        translation: { lang: 'en', status: 'draft', fallback: ['languages.python', 'compareQuestions'] },
      },
      'en',
    )
    renderApp('/linguagens/conceitos/memory-aliasing')
    expect(await screen.findByRole('heading', { level: 1, name: 'Memory and aliasing' })).toBeInTheDocument()
    expect(asked).toContain('concept:en')
    // Como no tópico: linha discreta abaixo do título, fora da linha do h1 e sem tag-warning.
    const note = screen.getByText('Draft translation, not reviewed')
    const title = screen.getByRole('heading', { level: 1, name: 'Memory and aliasing' })
    expect(note.closest('.tag-warning')).toBeNull()
    expect(note.closest('.topic-heading')).toBeNull()
    expect(title.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByText('Unreviewed draft')).not.toBeInTheDocument()
    const compare = screen.getByRole('region', { name: 'Comparison' })
    const c = within(compare).getByRole('region', { name: 'C' })
    expect(within(c).getByRole('figure', { name: 'C code: main.c' })).toBeInTheDocument()
    expect(within(c).getByRole('figure', { name: 'Expected output in C' })).toBeInTheDocument()
    expect(within(c).getByRole('button', { name: 'Copy the command to run in C' })).toBeInTheDocument()
    expect(within(c).getByText('Every assignment copies bytes.')).not.toHaveAttribute('lang')
    const python = within(compare).getByRole('region', { name: 'Python' })
    expect(within(python).getByText('Nomes apontam para objetos.')).toHaveAttribute('lang', 'pt-BR')
    expect(screen.getByRole('region', { name: 'Questions to compare' }).querySelector('[lang="pt-BR"]')).not.toBeNull()
    expect(screen.getByText(/run on your machine/)).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Languages compared' })).toBeInTheDocument()
  })

  it('the matrix is in English, with a pending badge for an untranslated concept', async () => {
    server.use(...signedIn({ locale: 'en' }))
    server.use(
      http.get('/api/curriculum/languages', () =>
        HttpResponse.json({
          ...index,
          concepts: index.concepts.map((c) => (c.id === 'errors' ? { ...c, translation: { lang: 'en', status: 'missing' } } : c)),
        }),
      ),
    )
    renderApp('/linguagens')
    const table = await screen.findByRole('table', { name: 'Concepts by language' })
    expect(within(table).getAllByRole('columnheader')[0]).toHaveTextContent('Concept')
    const errors = within(table).getByRole('row', { name: /Erros/ })
    expect(within(errors).getByRole('link', { name: 'Erros: códigos de retorno, exceções e Result' })).toHaveAttribute('lang', 'pt-BR')
    expect(within(errors).getByText('Translation pending')).toBeInTheDocument()
    expect(within(errors).getAllByRole('link', { name: /^Example in / })).toHaveLength(4)
    expect(within(errors).getByRole('cell', { name: 'Not applicable in TypeScript: TypeScript herda o modelo de JavaScript.' })).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Where it does not apply' })).getByRole('listitem')).toHaveTextContent(
      'TypeScript: TypeScript herda o modelo de JavaScript.',
    )
  })
})

/** Simula uma tela estreita (abaixo de 60rem); o jsdom não implementa matchMedia. */
function narrowScreen() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('max-width'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

describe('rolagem, abas e avisos (ciclo 3)', () => {
  it('código, comando, saída e a matriz rolam na horizontal: cada bloco é uma região focável e nomeada', async () => {
    setup()
    renderApp('/linguagens/conceitos/memory-aliasing')
    const c = await screen.findByRole('region', { name: 'C' })
    for (const name of ['Código em C: main.c', 'Comando para rodar em C', 'Saída esperada em C']) {
      const block = within(c).getByRole('region', { name })
      expect(block.tagName, name).toBe('PRE')
      expect(block, name).toHaveAttribute('tabindex', '0')
    }
  })

  it('a matriz rola dentro de uma região focável e nomeada', async () => {
    setup()
    renderApp('/linguagens')
    const scroller = await screen.findByRole('region', { name: 'Tabela de conceitos por linguagem' })
    expect(scroller).toHaveAttribute('tabindex', '0')
    expect(within(scroller).getByRole('table')).toBeInTheDocument()
  })

  it('em tela estreita, as duas linguagens viram abas em vez de empilhar', async () => {
    narrowScreen()
    setup()
    const { user } = renderApp('/linguagens/conceitos/memory-aliasing')
    const tabs = await screen.findByRole('tablist', { name: 'Linguagem exibida' })
    const [tabC, tabPython] = within(tabs).getAllByRole('tab')
    expect(tabC).toHaveAccessibleName('C')
    expect(tabPython).toHaveAccessibleName('Python')
    expect(tabC).toHaveAttribute('aria-selected', 'true')
    expect(tabPython).toHaveAttribute('tabindex', '-1')
    expect(screen.getByRole('tabpanel', { name: 'C' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'C' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Python' })).not.toBeInTheDocument()

    await user.click(tabPython!)
    expect(tabPython).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('region', { name: 'Python' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'C' })).not.toBeInTheDocument()

    // Setas movem o foco e a seleção entre as abas (padrão de tablist).
    await user.keyboard('{ArrowLeft}')
    expect(tabC).toHaveFocus()
    expect(tabC).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('region', { name: 'C' })).toBeInTheDocument()
  })

  it('em tela larga, sem abas: as duas colunas lado a lado', async () => {
    setup()
    renderApp('/linguagens/conceitos/memory-aliasing')
    expect(await screen.findByRole('region', { name: 'Python' })).toBeInTheDocument()
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
  })
})

describe('aviso único de rascunho', () => {
  const draft: Translation = { lang: 'en', status: 'draft' }
  const allDraft: LanguagesIndex = {
    tracks: index.tracks.map((t) => ({ ...t, translation: draft })),
    concepts: index.concepts.map((c) => ({ ...c, translation: draft })),
  }

  function setupIndex(body: LanguagesIndex) {
    server.use(...signedIn({ locale: 'en' }))
    server.use(http.get('/api/curriculum/languages', () => HttpResponse.json(body)))
  }

  it('/linguagens: tudo em rascunho vira um aviso só abaixo do intro, sem selo por item', async () => {
    setupIndex(allDraft)
    renderApp('/linguagens')
    await screen.findByRole('table', { name: 'Concepts by language' })
    const note = screen.getByRole('note')
    expect(note).toHaveTextContent('The English texts are drafts, not yet reviewed.')
    expect(document.querySelectorAll('.translation-badge')).toHaveLength(0)
  })

  it('/linguagens: sem maioria no mesmo estado, os selos por item continuam e não há aviso único', async () => {
    // Regra única (summarizeTranslation): aviso só com maioria estrita; aqui metade ou mais está revisada.
    const reviewed: Translation = { lang: 'en', status: 'reviewed' }
    setupIndex({
      tracks: allDraft.tracks.map((x, i) => (i % 2 === 0 ? { ...x, translation: reviewed } : x)),
      concepts: allDraft.concepts.map((c, i) => (i % 2 === 0 ? { ...c, translation: reviewed } : c)),
    })
    renderApp('/linguagens')
    await screen.findByRole('table', { name: 'Concepts by language' })
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
    expect(document.querySelectorAll('.translation-badge').length).toBeGreaterThan(0)
  })

  it('/linguagens/:lang: trilha e conceitos em rascunho viram um aviso só', async () => {
    setupIndex(allDraft)
    renderApp('/linguagens/python')
    expect(await screen.findByRole('heading', { level: 1, name: 'Python' })).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('The English texts are drafts, not yet reviewed.')
    expect(document.querySelectorAll('.translation-badge')).toHaveLength(0)
  })
})

describe('trilha: progresso do tópico ligado', () => {
  const progress = (topicId: string, status: TopicProgress['status']): TopicProgress => ({
    topicId, status, resourcesOpened: 0, resourcesFinished: 0, attempts: 0, submittedAttempts: 0,
    evidence: 0, sharedEvidence: 0, acceptedReviews: 0,
  })

  it('cada conceito mostra o estado do tópico ligado mais avançado, com o nome do tópico em texto', async () => {
    setup()
    server.use(
      http.get('/api/curriculum', () =>
        HttpResponse.json({ ...f.roadmap, topics: [...f.roadmap.topics, { ...pointers, prerequisites: [], related: [] }] }),
      ),
      http.get('/api/curriculum/languages', () =>
        HttpResponse.json({
          ...index,
          concepts: index.concepts.map((c) =>
            c.id === 'memory-aliasing' ? { ...c, topics: ['compilation-pipeline', 'pointers'] } : { ...c, topics: ['terminal-shell'] },
          ),
        }),
      ),
      http.get('/api/me/progress', () =>
        HttpResponse.json({ pointers: progress('pointers', 'practicing'), 'compilation-pipeline': progress('compilation-pipeline', 'exploring') }),
      ),
    )
    renderApp('/linguagens/python')
    const order = await screen.findByRole('list', { name: 'Ordem sugerida' })
    const [errors, memory] = within(order).getAllByRole('listitem')
    expect(await within(memory!).findByText('Praticando')).toBeInTheDocument()
    expect(within(memory!).getByText(/Tópico ligado: Ponteiros/)).toBeInTheDocument()
    expect(within(errors!).getByText('Não iniciado')).toBeInTheDocument()
    expect(within(errors!).getByText(/Tópico ligado: Terminal e shell/)).toBeInTheDocument()
  })

  it('o título da toolchain é um h2 de verdade dentro do callout', async () => {
    setup()
    renderApp('/linguagens/c')
    const toolchain = await screen.findByRole('region', { name: 'Toolchain dos exemplos' })
    expect(within(toolchain).getByRole('heading', { level: 2, name: 'Toolchain dos exemplos' })).not.toHaveClass('small')
  })
})
