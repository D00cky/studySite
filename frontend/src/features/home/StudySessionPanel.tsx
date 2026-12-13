import { useState, type FormEvent } from 'react'
import { useMe, usePolicies, useSessions, useStartSession, useUpdateSession } from '../../api/queries'
import type { SessionMode, StudySession, WeeklyMode } from '../../api/types'
import { Select, TextArea, TextField } from '../../components/Field'
import { ErrorMessage } from '../../components/Status'
import { useT } from '../../i18n'
import { useDates } from '../../lib/format'
import { usePolicyText } from '../../lib/policyText'
import { useTopicTitles } from '../../lib/useTopicTitles'

/** Começar e encerrar sessões de estudo. Uma sessão aberta é a sem endedAt. */
export function StudySessionPanel({ topicId }: { topicId?: string }) {
  const { data: sessions } = useSessions()
  const active = sessions?.find((s) => !s.endedAt)
  return active ? <ActiveSession session={active} /> : <StartSession topicId={topicId} />
}

/**
 * Rótulo curto do modo no select (o texto inteiro era cortado no celular); o tempo por
 * extenso e a descrição ficam na dica abaixo. Modo novo sem rótulo curto: só o título.
 */
const SHORT_TIME = new Set<SessionMode>(['survival', 'compact', 'standard', 'expansion', 'rescue'])

function StartSession({ topicId }: { topicId?: string }) {
  const t = useT()
  const { data: me } = useMe()
  const { data: policies } = usePolicies()
  const start = useStartSession()
  // Modos semanais são vocabulário de UI: catálogo por id; fora dele, o texto da policy em pt-BR.
  const vocab = usePolicyText()
  const shortLabel = (m: WeeklyMode) => (SHORT_TIME.has(m.id) ? `${m.title} · ${t(`home.session.shortTime.${m.id}`)}` : m.title)
  const [mode, setMode] = useState<string | undefined>()
  const selected = mode ?? me?.weeklyMode ?? 'compact'
  const found = policies?.weeklyModes.find((m) => m.id === selected)
  const modeInfo = found && vocab.mode(found)

  function submit(e: FormEvent) {
    e.preventDefault()
    start.mutate({ mode: selected, topicId })
  }

  if (!policies) return null

  return (
    <form className="panel stack" onSubmit={submit} aria-labelledby="start-session-title">
      <h2 id="start-session-title">{t('home.session.title')}</h2>
      <Select label={t('home.session.mode')} value={selected} onChange={(e) => setMode(e.target.value)}>
        {policies.weeklyModes.map((policyMode) => {
          const { value: m, lang } = vocab.mode(policyMode)
          return (
            <option key={m.id} value={m.id} lang={lang}>
              {shortLabel(m)}
            </option>
          )
        })}
      </Select>
      {modeInfo && (
        <p className="hint">
          <span lang={modeInfo.lang}>
            {modeInfo.value.time}. {modeInfo.value.description}
          </span>
          {!modeInfo.value.completesMilestones && ` ${t('home.session.rescueNote')}`}
        </p>
      )}
      <ErrorMessage error={start.error} />
      <button type="submit" className="button-secondary" disabled={start.isPending}>
        {t('home.session.start')}
      </button>
    </form>
  )
}

function ActiveSession({ session }: { session: StudySession }) {
  const t = useT()
  const fmt = useDates()
  const update = useUpdateSession()
  const topicTitle = useTopicTitles()
  const { data: policies } = usePolicies()
  const [form, setForm] = useState({ summary: '', restartNote: '', nextAction: '' })

  function submit(e: FormEvent) {
    e.preventDefault()
    update.mutate({ id: session.id, ...form, end: true })
  }

  return (
    <form className="panel stack" onSubmit={submit} aria-labelledby="active-session-title">
      <h2 id="active-session-title">{t('home.session.activeTitle')}</h2>
      <p className="muted small">
        {t('home.session.since', { date: fmt.dateTime(session.startedAt) })}
        {session.topicId && (
          <>
            {' · '}
            <span lang={topicTitle.lang(session.topicId)}>{topicTitle(session.topicId)}</span>
          </>
        )}
      </p>
      {policies && (
        <ol className="small">
          {policies.sessionTemplate.map((step) => (
            <li key={step.title}>
              <strong>{step.title}</strong> {t('home.session.stepMinutes', { minutes: step.minutes })} — {step.description}
            </li>
          ))}
        </ol>
      )}
      <TextArea
        label={t('home.session.summary')}
        placeholder={t('home.session.summaryPlaceholder')}
        rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
      <TextArea
        label={t('home.session.restartNote')}
        placeholder={t('home.session.restartPlaceholder')}
        rows={2}
        hint={t('home.session.restartHint')}
        value={form.restartNote}
        onChange={(e) => setForm({ ...form, restartNote: e.target.value })}
      />
      <TextField
        label={t('home.session.nextAction')}
        hint={t('home.session.nextActionHint')}
        value={form.nextAction}
        onChange={(e) => setForm({ ...form, nextAction: e.target.value })}
      />
      <ErrorMessage error={update.error} />
      <button type="submit" className="button-secondary" disabled={update.isPending}>
        {t('home.session.end')}
      </button>
    </form>
  )
}
