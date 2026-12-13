import { screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ApiError } from '../api/client'
import { renderIn } from '../test/render'
import { CopyButton } from './CopyButton'
import { EditorStatus } from './Field'
import { MarkdownEditor } from './MarkdownEditor'
import { ProgressTag } from './ProgressTag'
import { AttemptStatusTag, VisibilityTag } from './RecordTags'
import { ErrorMessage, Loading } from './Status'

describe('componentes comuns em inglês', () => {
  it('tags de status e de registro com texto em inglês', () => {
    renderIn('en', <><ProgressTag status="practicing" /><AttemptStatusTag status="submitted" /><VisibilityTag visibility="private" /></>)
    expect(screen.getByText('Practicing')).toHaveClass('tag')
    expect(screen.getByText('Completed')).toHaveClass('tag')
    expect(screen.getByText('Private')).toHaveClass('tag')
  })

  it('carregando, copiar e editor', () => {
    renderIn('en', <><Loading /><CopyButton text="x" /><EditorStatus text="ab" /><MarkdownEditor label="Notes" value="" onChange={() => {}} /></>)
    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument()
    expect(screen.getByText('Ln 1 · 2 characters')).toBeInTheDocument()
    expect(screen.getByRole('tablist', { name: 'Editor mode' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Write' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Preview' })).toBeInTheDocument()
  })

  it('erro da API: mensagem própria por status em inglês, detail só como fallback', () => {
    const { unmount } = renderIn('en', <MemoryRouter><ErrorMessage error={new ApiError(404, 'Tópico não encontrado')} /></MemoryRouter>)
    expect(screen.getByRole('alert')).toHaveTextContent("We couldn't find what you were looking for.")
    unmount()
    renderIn('en', <ErrorMessage error={new ApiError(418, 'Detalhe do backend')} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Detalhe do backend')
  })

  it('erro da API em pt-BR continua mostrando o detail do backend', () => {
    renderIn('pt-BR', <ErrorMessage error={new ApiError(404, 'Tópico não encontrado')} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Tópico não encontrado')
  })
})
