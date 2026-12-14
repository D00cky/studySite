import type { ReactNode } from 'react'
import type { Stage } from '../api/types'
import { useLabels } from '../lib/labels'

type Team = NonNullable<Stage['team']>

/** Forma por time, para não depender da cor: mira (Red, ataque autorizado) e escudo (Blue, defesa). */
const ICON: Record<Team, ReactNode> = {
  red: (
    <>
      <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8" cy="8" r="1.6" fill="currentColor" />
      <path d="M8 0.8v3M8 12.2v3M0.8 8h3M12.2 8h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  blue: (
    <path
      d="M8 1.2l5.6 2.1v4.1c0 3.4-2.3 6.1-5.6 7.4C4.7 13.5 2.4 10.8 2.4 7.4V3.3z"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  ),
}

/** Tag do time de um ramo de cyber: texto sempre visível, ícone decorativo e cor só como reforço. */
export function TeamTag({ team }: { team: Team }) {
  const labels = useLabels()
  return (
    <span className={`tag team-${team}`}>
      <svg className="team-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        {ICON[team]}
      </svg>
      {labels.team[team]}
    </span>
  )
}
