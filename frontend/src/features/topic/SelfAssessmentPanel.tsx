import { useState, type FormEvent } from 'react'
import { useAddSelfAssessment, usePolicies } from '../../api/queries'
import type { Policies, SelfAssessment } from '../../api/types'
import { TextField } from '../../components/Field'
import { ErrorMessage } from '../../components/Status'
import { useT } from '../../i18n'
import { useDates } from '../../lib/format'
import { usePolicyText } from '../../lib/policyText'

export function SelfAssessmentPanel({ topicId, history }: { topicId: string; history: SelfAssessment[] }) {
  const { data: policies } = usePolicies()
  const add = useAddSelfAssessment()
  const t = useT()
  const fmt = useDates()
  const vocab = usePolicyText()
  const latest = history[0]
  const [level, setLevel] = useState<number | null>(null)
  const [note, setNote] = useState('')

  if (!policies) return null

  function submit(e: FormEvent) {
    e.preventDefault()
    if (level === null) return
    add.mutate({ topicId, level, ...(note ? { note } : {}) }, { onSuccess: () => setNote('') })
  }

  return (
    <form className="panel stack" onSubmit={submit} aria-labelledby="self-title">
      <h2 id="self-title">{t('topic.self.title')}</h2>
      {latest && (
        <p className="muted small flush">
          {t('topic.self.latest', {
            level: latestLevel(policies.selfAssessmentLevels, latest.level, vocab),
            date: fmt.date(latest.createdAt),
          })}
        </p>
      )}
      <fieldset>
        <legend>{t('topic.self.question')}</legend>
        {policies.selfAssessmentLevels.map((policyLevel) => {
          // Vocabulário de UI: catálogo por nível; fora dele, o texto da policy em pt-BR.
          const { value: l, lang } = vocab.level(policyLevel)
          return (
            <label key={l.level} className="choice small">
              <input type="radio" name="level" value={l.level} checked={level === l.level} onChange={() => setLevel(l.level)} />
              <span>
                {l.level} —{' '}
                <span lang={lang}>
                  {l.title}
                  {l.description && (
                    <>
                      {' '}
                      <span className="muted">· {l.description}</span>
                    </>
                  )}
                </span>
              </span>
            </label>
          )
        })}
      </fieldset>
      <TextField label={t('topic.self.note')} value={note} onChange={(e) => setNote(e.target.value)} />
      <ErrorMessage error={add.error} />
      <button type="submit" className="button-secondary" disabled={level === null || add.isPending}>
        {t('topic.self.save')}
      </button>
      {add.isSuccess && <p className="success small">{t('topic.self.saved')}</p>}
    </form>
  )
}

/** Título do nível da última autoavaliação, no vocabulário do idioma (o número, se o nível sumiu da policy). */
function latestLevel(levels: Policies['selfAssessmentLevels'], level: number, vocab: ReturnType<typeof usePolicyText>) {
  const found = levels.find((l) => l.level === level)
  return found ? vocab.level(found).value.title : String(level)
}
