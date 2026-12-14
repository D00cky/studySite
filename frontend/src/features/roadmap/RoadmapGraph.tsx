import { useCallback, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import type { Area, Stage, TopicProgress, TopicSummary } from '../../api/types'
import { useT } from '../../i18n'
import { PROGRESS_TONE } from '../../lib/format'
import { useLabels } from '../../lib/labels'
import { stageTitle } from '../../lib/stageTitle'
import { useNodeLabel } from './nodeLabel'

interface Props {
  areas: Area[]
  stages: Stage[]
  topics: TopicSummary[]
  allTopics: TopicSummary[]
  progress: Record<string, TopicProgress>
  nextTopicId?: string
}

const COL_W = 232
const NODE_W = 200
const NODE_H = 66
const ROW_H = 84
/** Espaço do cabeçalho da coluna: uma linha da área (e do time) e até duas do título da etapa. */
const TOP = 70
const PAD = 16
/** Caracteres por linha que cabem no nó com --text-xs; o resto vai para a linha seguinte. */
const NODE_CHARS = 27
const LABEL_CHARS = 30

/**
 * Quebra o texto em até `maxLines` linhas por palavra. Se ainda sobrar texto, a última
 * linha termina em "…" e `cut` avisa para o nó ganhar um <title> com o texto inteiro.
 */
function wrap(text: string, perLine: number, maxLines: number): { lines: string[]; cut: boolean } {
  const lines: string[] = []
  let current = ''
  for (const word of text.split(/\s+/)) {
    const candidate = current ? `${current} ${word}` : word
    if (candidate.length <= perLine || !current) current = candidate
    else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  if (lines.length <= maxLines && lines.every((l) => l.length <= perLine)) return { lines, cut: false }
  const kept = lines.slice(0, maxLines)
  const last = kept[maxLines - 1] ?? ''
  kept[kept.length - 1] = `${last.slice(0, perLine - 1).trimEnd()}…`
  return { lines: kept, cut: true }
}

const NAV_KEYS = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End']

/**
 * Grafo de dependências: uma coluna por etapa, arestas do pré-requisito para o tópico.
 * Nós são botões com roving tabindex: uma só parada de Tab, setas movem entre nós
 * (esquerda/direita trocam de etapa, cima/baixo andam na etapa) e Enter/Espaço seleciona.
 * A Trilha continua sendo a visão principal para leitores de tela e telas pequenas.
 */
export function RoadmapGraph({ areas, stages, topics, allTopics, progress, nextTopicId }: Props) {
  const tr = useT()
  const labels = useLabels()
  const nodeLabel = useNodeLabel()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  // Nó com foco do teclado agora (some no blur); activeId continua sendo a parada de Tab.
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const nodeRefs = useRef(new Map<string, SVGGElement>())

  const layout = useMemo(() => {
    const columns = stages.filter((s) => topics.some((t) => t.stage === s.id))
    const grid = columns.map((stage) => topics.filter((t) => t.stage === stage.id).map((t) => t.id))
    const pos = new Map<string, { x: number; y: number; col: number; row: number }>()
    grid.forEach((ids, col) => ids.forEach((id, row) => pos.set(id, { x: PAD + col * COL_W, y: TOP + row * ROW_H, col, row })))
    const maxRows = Math.max(0, ...grid.map((ids) => ids.length))
    return { columns, grid, pos, width: PAD * 2 + columns.length * COL_W, height: TOP + maxRows * ROW_H + PAD }
  }, [stages, topics])

  const byId = useMemo(() => new Map(allTopics.map((t) => [t.id, t])), [allTopics])
  // Time de cada tópico (só ramos Red/Blue): o grafo nunca liga um time ao outro, mesmo com dado errado.
  const teamOf = useMemo(() => {
    const stageTeam = new Map(stages.map((s) => [s.id, s.team]))
    return new Map(allTopics.map((t) => [t.id, stageTeam.get(t.stage)]))
  }, [stages, allTopics])
  const crossesTeams = useCallback(
    (a: string, b: string) => {
      const ta = teamOf.get(a)
      const tb = teamOf.get(b)
      return ta !== undefined && tb !== undefined && ta !== tb
    },
    [teamOf],
  )
  const areaLabel = (stage: Stage) => {
    const area = areas.find((a) => a.id === stage.area)?.title ?? stage.area
    return stage.team ? tr('roadmap.areaTeam', { area, team: labels.team[stage.team] }) : area
  }
  const selected = selectedId ? byId.get(selectedId) : undefined
  // Arestas sob demanda: o nó focado (ou, sem foco, o selecionado) destaca as suas arestas
  // e esmaece os nós sem relação. A informação também está em texto no painel ao lado.
  const emphasis = focusedId ?? selectedId
  const related = useMemo(() => {
    if (!emphasis) return null
    const own = byId.get(emphasis)
    const ids = new Set([emphasis])
    for (const p of own?.prerequisites ?? []) if (!crossesTeams(p, emphasis)) ids.add(p)
    for (const t of allTopics) if (t.prerequisites.includes(emphasis) && !crossesTeams(emphasis, t.id)) ids.add(t.id)
    return ids
  }, [emphasis, byId, allTopics, crossesTeams])
  const unlocks = selected
    ? allTopics.filter((t) => t.prerequisites.includes(selected.id) && !crossesTeams(selected.id, t.id))
    : []

  // Parada de Tab: o último nó focado, senão o selecionado, o sugerido ou o primeiro.
  const tabStop =
    [activeId, selectedId, nextTopicId].find((id): id is string => !!id && layout.pos.has(id)) ?? layout.grid[0]?.[0]

  function neighbour(id: string, key: string): string | undefined {
    const p = layout.pos.get(id)
    if (!p) return undefined
    const { grid } = layout
    switch (key) {
      case 'ArrowDown':
        return grid[p.col]![Math.min(p.row + 1, grid[p.col]!.length - 1)]
      case 'ArrowUp':
        return grid[p.col]![Math.max(p.row - 1, 0)]
      case 'ArrowRight':
      case 'ArrowLeft': {
        const col = grid[p.col + (key === 'ArrowRight' ? 1 : -1)]
        return col ? col[Math.min(p.row, col.length - 1)] : id
      }
      case 'Home':
        return grid[0]?.[0]
      case 'End':
        return grid.at(-1)?.at(-1)
    }
    return undefined
  }

  function onKey(e: KeyboardEvent, id: string) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      setSelectedId(id)
    } else if (NAV_KEYS.includes(e.key)) {
      e.preventDefault()
      const target = neighbour(id, e.key)
      if (target) {
        setActiveId(target)
        nodeRefs.current.get(target)?.focus()
      }
    }
  }

  return (
    <div className="graph-layout">
      <div className="graph-main">
      <p className="muted small">{tr('roadmap.graph.help')}</p>
      <div className="graph-wrap">
        <svg width={layout.width} height={layout.height} role="group" aria-label={tr('roadmap.graph.label')}>
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className="graph-arrow" />
            </marker>
            <marker id="arrow-on" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className="graph-arrow-on" />
            </marker>
          </defs>
          {layout.columns.map((stage, col) => {
            const label = wrap(stage.kind === 'core' ? `${stage.order}. ${stage.title}` : stageTitle(stage), LABEL_CHARS, 2)
            return (
              <g key={stage.id} className={`area-${stage.area}`}>
                <rect className="graph-col-stripe" x={PAD + col * COL_W} y={2} width={NODE_W} height={3} rx={1.5} />
                <text x={PAD + col * COL_W} y={20} className="graph-area-label">
                  {areaLabel(stage)}
                </text>
                <text x={PAD + col * COL_W} y={38} className="graph-stage-label">
                  {label.cut && <title>{stage.title}</title>}
                  {label.lines.map((line, i) => (
                    <tspan key={i} x={PAD + col * COL_W} dy={i === 0 ? 0 : 16}>
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            )
          })}
          {topics.flatMap((t) =>
            t.prerequisites
              .filter((p) => layout.pos.has(p) && !crossesTeams(p, t.id))
              .map((p) => {
                const from = layout.pos.get(p)!
                const to = layout.pos.get(t.id)!
                const y1 = from.y + NODE_H / 2
                const y2 = to.y + NODE_H / 2
                const highlight = emphasis === t.id || emphasis === p
                // Mesma coluna (ou para trás): arco pelo lado esquerdo, para não cruzar os nós.
                const d =
                  to.x <= from.x
                    ? `M${from.x},${y1} C${from.x - 28},${y1} ${to.x - 28},${y2} ${to.x},${y2}`
                    : `M${from.x + NODE_W},${y1} C${(from.x + NODE_W + to.x) / 2},${y1} ${(from.x + NODE_W + to.x) / 2},${y2} ${to.x},${y2}`
                return (
                  <path
                    key={`${p}->${t.id}`}
                    data-edge={`${p}->${t.id}`}
                    d={d}
                    className={`graph-edge${highlight ? ' highlight' : ''}`}
                    markerEnd={highlight ? 'url(#arrow-on)' : 'url(#arrow)'}
                    aria-hidden="true"
                  />
                )
              }),
          )}
          {topics.map((t) => {
            const p = layout.pos.get(t.id)
            if (!p) return null
            const status = progress[t.id]?.status ?? 'not_started'
            const isNext = t.id === nextTopicId
            const title = wrap(t.title, NODE_CHARS, 2)
            const classes = [
              'graph-node',
              PROGRESS_TONE[status],
              t.status === 'planned' ? 'planned' : '',
              isNext ? 'is-next' : '',
              selectedId === t.id ? 'selected' : '',
              related && !related.has(t.id) ? 'is-dimmed' : '',
            ]
            return (
              <g
                key={t.id}
                ref={(el) => {
                  if (el) nodeRefs.current.set(t.id, el)
                  else nodeRefs.current.delete(t.id)
                }}
                role="button"
                tabIndex={t.id === tabStop ? 0 : -1}
                aria-pressed={selectedId === t.id}
                aria-label={nodeLabel(t, status, isNext)}
                className={classes.filter(Boolean).join(' ')}
                transform={`translate(${p.x},${p.y})`}
                onClick={() => {
                  setActiveId(t.id)
                  setSelectedId(t.id)
                }}
                onFocus={() => {
                  setActiveId(t.id)
                  setFocusedId(t.id)
                }}
                onBlur={() => setFocusedId((id) => (id === t.id ? null : id))}
                onKeyDown={(e) => onKey(e, t.id)}
              >
                {/* Tooltip nativo com o título inteiro quando ele não coube em duas linhas. */}
                {title.cut && <title>{t.title}</title>}
                <rect className="graph-node-box" width={NODE_W} height={NODE_H} rx={8} />
                {/* Faixa de status de 3px à esquerda, a mesma linguagem do nó da Trilha. */}
                <rect className="graph-node-stripe" x={0.5} y={6} width={3} height={NODE_H - 12} rx={1.5} />
                <text x={10} y={18} className="graph-node-title">
                  {title.lines.map((line, i) => (
                    <tspan key={i} x={10} dy={i === 0 ? 0 : 15}>
                      {line}
                    </tspan>
                  ))}
                </text>
                <text x={10} y={NODE_H - 10} className="graph-node-status">
                  {labels.progress[status]}
                </text>
                {isNext && (
                  <text x={NODE_W - 10} y={NODE_H - 10} textAnchor="end" className="graph-node-next">
                    {tr('roadmap.next')}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>
      </div>
      <section aria-label={tr('roadmap.graph.selected')} className="panel graph-aside" aria-live="polite">
        {selected ? (
          <>
            <h2>{selected.title}</h2>
            <p>{selected.objective}</p>
            <h3>{tr('roadmap.graph.prerequisites')}</h3>
            {selected.prerequisites.length === 0 ? (
              <p className="muted">{tr('roadmap.graph.none')}</p>
            ) : (
              <ul>
                {selected.prerequisites.map((id) => (
                  <li key={id}>
                    <Link to={`/topicos/${id}`}>{byId.get(id)?.title ?? id}</Link>
                  </li>
                ))}
              </ul>
            )}
            <h3>{tr('roadmap.graph.unlocks')}</h3>
            {unlocks.length === 0 ? (
              <p className="muted">{tr('roadmap.graph.unlocksNone')}</p>
            ) : (
              <ul>
                {unlocks.map((t) => (
                  <li key={t.id}>
                    <Link to={`/topicos/${t.id}`}>{t.title}</Link>
                  </li>
                ))}
              </ul>
            )}
            <Link className="button" to={`/topicos/${selected.id}`}>
              {tr('roadmap.graph.openTopic')}
            </Link>
          </>
        ) : (
          <p className="muted">{tr('roadmap.graph.empty')}</p>
        )}
      </section>
    </div>
  )
}
