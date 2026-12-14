import { useState, type FormEvent } from 'react'
import { useStartAttempt, useUpdateAttempt } from '../../api/queries'
import type { Attempt, Stage, Topic } from '../../api/types'
import { TextArea, TextField } from '../../components/Field'
import { InlineMarkdown } from '../../components/Markdown'
import { MarkdownEditor } from '../../components/MarkdownEditor'
import { AttemptStatusTag } from '../../components/RecordTags'
import { ErrorMessage } from '../../components/Status'
import { useT } from '../../i18n'
import { asSentence } from '../../lib/text'
import { contentLang } from '../../lib/translation'
import { AiHelper, AiHelperLocked } from './AiHelper'

interface ExercisePanelProps {
  topic: Topic
  stage: Stage
  attempts: Attempt[]
  /** "Começar exercício" é o botão primário da coluna (o passo atual do ciclo). */
  primaryStart?: boolean
  /** Chamado depois de concluir a tentativa, para levar ao registro da evidência. */
  onCompleted?: () => void
}

type UpdateAttempt = ReturnType<typeof useUpdateAttempt>
type AttemptChange = Parameters<UpdateAttempt['mutate']>[0]

export function ExercisePanel({ topic, stage, attempts, primaryStart = true, onCompleted }: ExercisePanelProps) {
  const active = attempts.find((a) => a.status === 'in_progress')
  const past = attempts.filter((a) => a !== active)
  // A mutação mora no painel: concluir desmonta a tentativa ativa (refetch), e o
  // retorno do mutate precisa chegar para confirmar e levar à evidência.
  const update = useUpdateAttempt()
  const t = useT()
  const [completed, setCompleted] = useState(false)

  function save(change: AttemptChange) {
    const completing = change.status === 'submitted'
    update.mutate(change, {
      onSuccess: () => {
        if (!completing) return
        setCompleted(true)
        onCompleted?.()
      },
    })
  }

  return (
    <section className="panel stack" aria-labelledby="exercise-panel-title">
      <h2 id="exercise-panel-title">{active ? t('topic.attempt.titleActive') : t('topic.attempt.title')}</h2>
      <p role="status" className="small success flush">
        {completed && !active ? t('topic.attempt.completed') : ''}
      </p>
      {active ? (
        <ActiveAttempt topic={topic} stage={stage} attempt={active} update={update} onSave={save} />
      ) : (
        <>
          <StartAttempt topic={topic} primary={primaryStart} />
          <AiHelperLocked />
        </>
      )}
      {past.length > 0 && (
        <details>
          <summary>{t('topic.attempt.past', { count: past.length })}</summary>
          <ul className="list-plain details-body small">
            {past.map((a) => (
              <li key={a.id}>
                <AttemptStatusTag status={a.status} />
                {a.prediction && (
                  <>
                    {' '}
                    {t('topic.attempt.pastPrediction')} <InlineMarkdown text={a.prediction} />
                  </>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

function StartAttempt({ topic, primary }: { topic: Topic; primary: boolean }) {
  const start = useStartAttempt()
  const t = useT()
  const [prediction, setPrediction] = useState('')
  // Tópicos planejados não têm exercício oficial; a pessoa nomeia a prática livre.
  const [freeName, setFreeName] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    start.mutate({
      topicId: topic.id,
      ...(topic.exercise ? {} : { exerciseId: freeName }),
      ...(prediction ? { prediction } : {}),
    })
  }

  return (
    <form onSubmit={submit} className="stack">
      {topic.exercise ? (
        <p className="small flush">
          {/* O título vira frase própria: ganha ponto só se já não terminar em pontuação ("?." não). */}
          {t.rich('topic.attempt.exerciseIntro', {
            title: contentLang(topic.translation)('exercise.title') ? (
              <span lang="pt-BR">{asSentence(topic.exercise.title)}</span>
            ) : (
              asSentence(topic.exercise.title)
            ),
          })}
        </p>
      ) : (
        <TextField
          label={t('topic.attempt.freeName')}
          required
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          hint={t('topic.attempt.freeNameHint')}
          value={freeName}
          onChange={(e) => setFreeName(e.target.value)}
        />
      )}
      <TextArea
        label={t('topic.attempt.prediction')}
        placeholder={t('topic.attempt.predictionPlaceholder')}
        rows={3}
        hint={topic.exercise ? <InlineMarkdown text={topic.exercise.prediction} /> : undefined}
        value={prediction}
        onChange={(e) => setPrediction(e.target.value)}
      />
      <ErrorMessage error={start.error} />
      <button type="submit" className={primary ? undefined : 'button-secondary'} disabled={start.isPending}>
        {t('topic.attempt.start')}
      </button>
    </form>
  )
}

interface ActiveAttemptProps {
  topic: Topic
  stage: Stage
  attempt: Attempt
  update: UpdateAttempt
  onSave: (change: AttemptChange) => void
}

function ActiveAttempt({ topic, stage, attempt, update, onSave }: ActiveAttemptProps) {
  const t = useT()
  const [notes, setNotes] = useState(attempt.notes ?? '')
  const [ai, setAi] = useState(attempt.aiAssistance ?? '')

  function save(status?: Attempt['status']) {
    onSave({ id: attempt.id, notes, aiAssistance: ai || undefined, ...(status ? { status } : {}) })
  }

  return (
    <>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        {attempt.prediction && (
          <p className="small flush">
            <span className="muted">{t('topic.attempt.yourPrediction')}</span> <InlineMarkdown text={attempt.prediction} />
          </p>
        )}
        <MarkdownEditor
          label={t('topic.attempt.notes')}
          placeholder={t('topic.attempt.notesPlaceholder')}
          rows={6}
          hint={t('topic.attempt.notesHint')}
          value={notes}
          onChange={setNotes}
        />
        <TextArea
          label={t('topic.attempt.ai')}
          placeholder={t('topic.attempt.aiPlaceholder')}
          rows={2}
          hint={t('topic.attempt.aiHint')}
          value={ai}
          onChange={(e) => setAi(e.target.value)}
        />
        <ErrorMessage error={update.error} />
        <div className="row">
          <button type="submit" className="button-secondary" disabled={update.isPending}>
            {t('topic.attempt.save')}
          </button>
          <button type="button" onClick={() => save('submitted')} disabled={update.isPending}>
            {t('topic.attempt.finish')}
          </button>
        </div>
      </form>
      <AiHelper topic={topic} stage={stage} attempt={{ ...attempt, aiAssistance: ai || undefined }} onRecorded={setAi} />
    </>
  )
}
