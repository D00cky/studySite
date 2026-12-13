import type { Stage } from '../../api/types'

/**
 * Etapa do tronco de onde um ramo sai: a etapa core de maior `order` entre as
 * dependências do ramo. Outros ramos e ids desconhecidos em `dependsOn` não contam;
 * sem nenhuma etapa core, o ramo não tem ponto de saída (undefined).
 */
export function branchAnchor(branch: Stage, stages: Stage[]): Stage | undefined {
  return stages
    .filter((s) => s.kind === 'core' && branch.dependsOn.includes(s.id))
    .reduce<Stage | undefined>((best, s) => (!best || s.order > best.order ? s : best), undefined)
}
