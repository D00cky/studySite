import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { TextArea } from './Field'
import { MarkdownEditor } from './MarkdownEditor'

function Harness() {
  const [value, setValue] = useState('')
  return <MarkdownEditor label="Achados" value={value} onChange={setValue} />
}

describe('editor markdown', () => {
  it('escreve em markdown e visualiza o resultado', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    expect(screen.getByText(/Markdown/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Achados'), '## Resultado{enter}{enter}`gcc -c` gerou o .o')
    await user.click(screen.getByRole('tab', { name: 'Visualizar' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Resultado' })).toBeInTheDocument()
    expect(screen.getByText('gcc -c', { selector: 'code' })).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Escrever' }))
    expect(screen.getByLabelText('Achados')).toHaveValue('## Resultado\n\n`gcc -c` gerou o .o')
  })
})

describe('abas do editor', () => {
  it('seguem o padrão tablist: setas trocam e selecionam a aba, só a ativa entra no Tab', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const write = screen.getByRole('tab', { name: 'Escrever' })
    const preview = screen.getByRole('tab', { name: 'Visualizar' })
    expect(write).toHaveAttribute('tabindex', '0')
    expect(preview).toHaveAttribute('tabindex', '-1')
    write.focus()
    await user.keyboard('{ArrowRight}')
    expect(preview).toHaveAttribute('aria-selected', 'true')
    expect(preview).toHaveFocus()
    expect(screen.getByRole('tabpanel', { name: 'Visualizar' })).toBeVisible()
    await user.keyboard('{ArrowRight}')
    expect(write).toHaveAttribute('aria-selected', 'true')
    expect(write).toHaveFocus()
    await user.keyboard('{End}')
    expect(preview).toHaveFocus()
    await user.keyboard('{Home}')
    expect(write).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(preview).toHaveAttribute('aria-selected', 'true')
  })
})

describe('janela de editor', () => {
  it('mostra linhas e caracteres numa linha de status que acompanha a digitação', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    expect(screen.getByText('Ln 1 · 0 caracteres')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Achados'), 'gcc{enter}ld')
    expect(screen.getByText('Ln 2 · 6 caracteres')).toBeInTheDocument()
  })

  it('a área de texto simples também tem a linha de status, sem abas de markdown', async () => {
    const user = userEvent.setup()
    render(<TextArea label="Nota de retomada" />)
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Nota de retomada'), 'a')
    expect(screen.getByText('Ln 1 · 1 caractere')).toBeInTheDocument()
  })
})
