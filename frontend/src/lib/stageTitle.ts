import type { Stage } from '../api/types'

/** Título de etapa no roadmap: sem o prefixo "Ramo: " e com a primeira letra maiúscula ("Fundamentos de frontend"). */
export function stageTitle(stage: Stage) {
  const text = stage.title.replace(/^Ramo: /, '')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
