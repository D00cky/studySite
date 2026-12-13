import { useState, type FormEvent } from 'react'
import { useAddSignal, useGroupSignals, useMe, useResolveSignal } from '../../api/queries'
import type { GroupDetail, HelpSignal } from '../../api/types'
import { Select, TextArea } from '../../components/Field'
import { InlineMarkdown } from '../../components/Markdown'
import { EmptyState, ErrorMessage } from '../../components/Status'
import { useT } from '../../i18n'
import { useDates } from '../../lib/format'
import { useTopicTitles } from '../../lib/useTopicTitles'

const KINDS: HelpSignal['kind'][] = ['blocker', 'want_help', 'can_help']

export function SignalsSection({ group }: { group: GroupDetail }) {
  const t = useT()
  const { dateTime: formatDateTime } = useDates()
  const { data: me } = useMe()
  const { data: signals = [] } = useGroupSignals(group.id)
  const add = useAddSignal(group.id)
  const resolve = useResolveSignal()
  const topicTitle = useTopicTitles()
  const [kind, setKind] = useState<HelpSignal['kind']>('blocker')
  const [body, setBody] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    add.mutate({ kind, body }, { onSuccess: () => setBody('') })
  }

  return (
    <section className="panel stack" aria-labelledby="help-title">
      <h2 id="help-title">{t('team.help.title')}</h2>
      {signals.length > 0 ? (
        <ul className="list-plain">
          {signals.map((s) => (
            <li key={s.id}>
              <div className="row small">
                <span className={`tag ${s.kind === 'blocker' ? 'tag-danger' : 'tag-accent'}`}>{t(`team.help.kind.${s.kind}`)}</span>
                <strong>{s.displayName}</strong>
                {s.topicId && <span className="muted">{topicTitle(s.topicId)}</span>}
                <span className="muted">{formatDateTime(s.createdAt)}</span>
              </div>
              <p className="team-signal-body">
                <InlineMarkdown text={s.body} />
              </p>
              {(s.userId === me?.id || group.myRole === 'mentor') && (
                <button type="button" className="button-quiet" onClick={() => resolve.mutate(s.id)}>
                  {t('team.help.resolve')}
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={t('team.help.emptyTitle')}>{t('team.help.emptyBody')}</EmptyState>
      )}
      <details>
        <summary>{t('team.help.open')}</summary>
      <form onSubmit={submit} className="stack details-body">
        <Select label={t('team.help.kindLabel')} value={kind} onChange={(e) => setKind(e.target.value as HelpSignal['kind'])}>
          {KINDS.map((value) => (
            <option key={value} value={value}>
              {t(`team.help.kind.${value}`)}
            </option>
          ))}
        </Select>
        <TextArea label={t('team.help.bodyLabel')} placeholder={t('team.help.bodyPlaceholder')} required rows={2} value={body} onChange={(e) => setBody(e.target.value)} />
        <ErrorMessage error={add.error ?? resolve.error} />
        <button type="submit" className="button-secondary" disabled={add.isPending}>
          {t('team.help.send')}
        </button>
      </form>
      </details>
    </section>
  )
}
