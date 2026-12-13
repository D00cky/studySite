import { useEffect, useRef, useState } from 'react'
import { useFocusCalendar } from '../../api/queries'
import { useFormat, useT } from '../../i18n'
import { useDates } from '../../lib/format'

const DAY = 86_400_000
/** 2024-01-01 foi uma segunda-feira: base para os nomes dos dias da semana. */
const MONDAY = Date.UTC(2024, 0, 1)
/** Linhas com rótulo na coluna dos dias (segunda, quarta e sexta), como no GitHub. */
const LABELED_WEEKDAYS = new Set([0, 2, 4])
/** "out." → "out": abreviação do Intl sem o ponto final. */
const noDot = (s: string) => s.replace(/\.$/, '')
const capitalized = (s: string) => s.replace(/^./, (c) => c.toLocaleUpperCase())

// Datas como dias UTC à meia-noite: o servidor já agrupou no fuso de quem pede.
const toMs = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)))
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
/** 0 = sem estudo; 1 até 24 min; 2 até 49; 3 até 99; 4 a partir de 100 min. */
const level = (minutes: number) => (minutes <= 0 ? 0 : minutes < 25 ? 1 : minutes < 50 ? 2 : minutes < 100 ? 3 : 4)

/**
 * Calendário de estudo no estilo do GitHub: um quadrado por dia, mais escuro quanto mais
 * tempo de foco. Mostra quantos dias tiveram estudo, nunca "dias seguidos".
 */
export function StudyCalendar() {
  const t = useT()
  const [year, setYear] = useState<number | null>(null)
  const { data } = useFocusCalendar(year)

  return (
    <section className="panel calendar-panel" aria-labelledby="calendar-title">
      <div className="calendar-head">
        <h2 id="calendar-title">{t('progress.calendar.title')}</h2>
        <div className="segmented" role="group" aria-label={t('progress.calendar.period')}>
          <button type="button" aria-pressed={year === null} onClick={() => setYear(null)}>
            {t('progress.calendar.last12Months')}
          </button>
          {[...(data?.years ?? [])].reverse().map((y) => (
            <button key={y} type="button" aria-pressed={year === y} onClick={() => setYear(y)}>
              {y}
            </button>
          ))}
        </div>
      </div>
      {data && <CalendarGrid from={data.from} to={data.to} days={data.days} />}
    </section>
  )
}

function CalendarGrid({ from, to, days }: { from: string; to: string; days: { date: string; minutes: number }[] }) {
  const t = useT()
  const f = useFormat()
  const { minutes: formatMinutes } = useDates()
  // Nomes de mês e de dia da semana vêm do Intl, no idioma da interface (UTC: o dia não se desloca).
  const monthName = (ms: number) => noDot(f.date(ms, { month: 'short', timeZone: 'UTC' }))
  const weekdayLabels = [0, 1, 2, 3, 4, 5, 6].map((i) =>
    LABELED_WEEKDAYS.has(i) ? capitalized(noDot(f.date(MONDAY + i * DAY, { weekday: 'short', timeZone: 'UTC' }))) : '',
  )
  const dayName = (ms: number) => f.date(ms, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
  const minutesByDay = new Map(days.map((d) => [d.date, d.minutes]))
  const first = toMs(from)
  const last = toMs(to)
  // Semanas de segunda a domingo cobrindo o período inteiro.
  const start = first - ((new Date(first).getUTCDay() + 6) % 7) * DAY
  const weeks = Math.ceil((last - start + DAY) / (7 * DAY))
  const cells: { iso: string; inRange: boolean }[] = []
  for (let i = 0; i < weeks * 7; i++) {
    const ms = start + i * DAY
    cells.push({ iso: toIso(ms), inRange: ms >= first && ms <= last })
  }
  // Uma casa por semana na linha dos meses: o rótulo fica na semana em que o mês começa.
  const monthOfWeek: string[] = []
  for (let w = 0; w < weeks; w++) {
    const week = cells.slice(w * 7, w * 7 + 7).filter((c) => c.inRange)
    const ref = week.find((c) => c.iso.endsWith('-01')) ?? (w === 0 ? week[0] : undefined)
    monthOfWeek.push(ref ? monthName(toMs(ref.iso)) : '')
  }
  const scroller = useRef<HTMLDivElement>(null)
  // Em telas estreitas, abre já mostrando as semanas mais recentes (à direita).
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [from, to])
  const studied = days.filter((d) => d.minutes > 0)
  const total = studied.reduce((sum, d) => sum + d.minutes, 0)
  const summary = t('progress.calendar.gridSummary', {
    days: t('progress.calendar.studyDays', { count: studied.length }),
    minutes: formatMinutes(total),
  })

  return (
    <>
      <p className="calendar-summary">
        {t.rich('progress.calendar.summary', {
          days: <strong>{t('progress.calendar.days', { count: studied.length })}</strong>,
          minutes: <strong>{formatMinutes(total)}</strong>,
        })}
      </p>
      <div className="calendar-scroll" ref={scroller} tabIndex={0} role="group" aria-label={t('progress.calendar.scrollLabel')}>
        <div className="calendar">
          <div className="calendar-months" aria-hidden="true">
            {monthOfWeek.map((label, w) => (
              <span key={w}>{label}</span>
            ))}
          </div>
          <div className="calendar-weekdays" aria-hidden="true">
            {weekdayLabels.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="calendar-grid" role="list" aria-label={t('progress.calendar.gridLabel', { summary })}>
            {cells.map((c) => {
              if (!c.inRange) return <span key={c.iso} className="calendar-cell out" aria-hidden="true" />
              const minutes = minutesByDay.get(c.iso) ?? 0
              const date = dayName(toMs(c.iso))
              const name =
                minutes > 0
                  ? t('progress.calendar.dayWithFocus', { minutes: formatMinutes(minutes), date })
                  : t('progress.calendar.dayEmpty', { date })
              return <span key={c.iso} role="listitem" className="calendar-cell" data-level={level(minutes)} aria-label={name} title={name} />
            })}
          </div>
        </div>
      </div>
      <div className="calendar-legend" aria-hidden="true">
        <span>{t('progress.calendar.less')}</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className="calendar-cell" data-level={l} />
        ))}
        <span>{t('progress.calendar.more')}</span>
      </div>
    </>
  )
}
