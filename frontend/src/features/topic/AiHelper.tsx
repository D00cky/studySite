import { useMemo, useState, type FormEvent } from 'react'
import { usePolicies, useUpdateAttempt } from '../../api/queries'
import type { Attempt, Policies, Stage, Topic } from '../../api/types'
import { CopyButton } from '../../components/CopyButton'
import { Select, TextArea } from '../../components/Field'
import { ErrorMessage } from '../../components/Status'
import { useT, type TFunction } from '../../i18n'
import { useDates } from '../../lib/format'

type Mode = 'hint' | 'error' | 'review' | 'quiz'

const MODES: Mode[] = ['hint', 'error', 'review', 'quiz']

// Nomes próprios das ferramentas; só "outra" muda com o idioma.
const TOOLS = ['ChatGPT', 'Gemini', 'Claude', 'Copilot', 'DeepSeek']

const nowIso = () => new Date().toISOString()

// Etapas 1–8 são fundamentos (política "foundations"); o resto, inclusive os ramos, é aplicação.
const isFoundations = (stage: Stage) => stage.kind === 'core' && stage.order <= 8

type CheckId = 'ran' | 'source' | 'explain' | 'noSolution' | 'readLines'

/** Itens da verificação: o último muda entre fundamentos (sem solução pronta) e aplicação. */
function checklist(foundations: boolean): CheckId[] {
  return ['ran', 'source', 'explain', foundations ? 'noSolution' : 'readLines']
}

/**
 * Prompt no idioma da interface: o pedido à IA e a língua da resposta seguem quem estuda.
 * As expectativas da política vêm do conteúdo, como estão.
 */
function buildPrompt({
  t,
  topic,
  stage,
  attempt,
  mode,
  output,
  policies,
}: {
  t: TFunction
  topic: Topic
  stage: Stage
  attempt: Attempt
  mode: Mode
  output: string
  policies?: Policies
}) {
  const foundations = isFoundations(stage)
  const policy = policies?.aiPolicy.find((p) => p.id === (foundations ? 'foundations' : 'applied'))
  const lines = [
    t('topic.ai.prompt.intro'),
    '',
    t('topic.ai.prompt.context'),
    t('topic.ai.prompt.topic', { topic: topic.title, order: stage.order, stage: stage.title }),
    t('topic.ai.prompt.objective', { objective: topic.objective }),
    ...(topic.exercise ? [t('topic.ai.prompt.exercise', { exercise: topic.exercise.title })] : []),
    ...(attempt.prediction ? [t('topic.ai.prompt.prediction', { prediction: attempt.prediction })] : []),
    ...(attempt.notes ? [t('topic.ai.prompt.notes', { notes: attempt.notes })] : []),
    ...(output.trim() ? ['', t('topic.ai.prompt.output'), '```', output.trim(), '```'] : []),
    '',
    t('topic.ai.prompt.want'),
    t(`topic.ai.modes.${mode}.ask`),
    '',
    t('topic.ai.prompt.rules'),
    foundations ? t('topic.ai.prompt.ruleFoundations') : t('topic.ai.prompt.ruleApplied'),
    ...(policy?.expectations ?? []).map((e) => `- ${e}`),
    t('topic.ai.prompt.language'),
    t('topic.ai.prompt.unsure'),
    '',
    t('topic.ai.prompt.end'),
    t('topic.ai.prompt.verify'),
    t('topic.ai.prompt.uncertain'),
  ]
  return lines.join('\n')
}

/** Antes da tentativa: a seção aparece, mas só explica como liberar (a política pede tentar antes). */
export function AiHelperLocked() {
  const t = useT()
  return (
    <section className="ai-helper ai-helper-locked" aria-labelledby="ai-helper-title">
      <h3 id="ai-helper-title">{t('topic.ai.title')}</h3>
      <p className="small muted">{t('topic.ai.locked')}</p>
    </section>
  )
}

/**
 * Ajuda de IA sem integração: o site monta o prompt com contexto e regras da etapa,
 * a pessoa usa a IA que quiser e volta para verificar e registrar o que aproveitou.
 */
export function AiHelper({
  topic,
  stage,
  attempt,
  onRecorded,
}: {
  topic: Topic
  stage: Stage
  attempt: Attempt
  onRecorded: (aiAssistance: string) => void
}) {
  const { data: policies } = usePolicies()
  const update = useUpdateAttempt()
  const t = useT()
  const fmt = useDates()
  const foundations = isFoundations(stage)
  const [mode, setMode] = useState<Mode>('hint')
  const [output, setOutput] = useState('')
  const [tool, setTool] = useState(TOOLS[0]!)
  const [excerpt, setExcerpt] = useState('')
  const [understood, setUnderstood] = useState('')
  const [checked, setChecked] = useState<CheckId[]>([])
  const [howVerified, setHowVerified] = useState('')
  const [tooLong, setTooLong] = useState(false)
  const prompt = useMemo(
    () => buildPrompt({ t, topic, stage, attempt, mode, output, policies }),
    [t, topic, stage, attempt, mode, output, policies],
  )
  const modeLabel = t(`topic.ai.modes.${mode}.label`)
  const tools = [...TOOLS, t('topic.ai.otherTool')]

  function record(e: FormEvent) {
    e.preventDefault()
    // O registro fica no idioma em que a pessoa estudava; vira texto da tentativa, não muda depois.
    const firstOutputLine = output.trim().split('\n')[0]
    const entry = [
      t('topic.ai.entry.heading', { mode: modeLabel, tool, date: fmt.date(nowIso()) }),
      firstOutputLine
        ? t('topic.ai.entry.requestWithOutput', { mode: modeLabel, output: firstOutputLine })
        : t('topic.ai.entry.request', { mode: modeLabel }),
      t('topic.ai.entry.excerpt'),
      ...excerpt.trim().split('\n').map((l) => `> ${l}`),
      t('topic.ai.entry.understood', { text: understood.trim() }),
      t('topic.ai.entry.verification'),
      ...checklist(foundations).map((id) => `- [${checked.includes(id) ? 'x' : ' '}] ${t(`topic.ai.checklist.${id}`)}`),
      ...(howVerified.trim() ? [t('topic.ai.entry.howVerified', { text: howVerified.trim() })] : []),
    ].join('\n')
    const aiAssistance = attempt.aiAssistance ? `${attempt.aiAssistance}\n\n${entry}` : entry
    if (aiAssistance.length > 4000) {
      setTooLong(true)
      return
    }
    setTooLong(false)
    update.mutate(
      { id: attempt.id, aiAssistance },
      {
        onSuccess: () => {
          onRecorded(aiAssistance)
          setExcerpt('')
          setUnderstood('')
          setChecked([])
          setHowVerified('')
        },
      },
    )
  }

  return (
    <section className="ai-helper" aria-labelledby="ai-helper-title">
      <h3 id="ai-helper-title">{t('topic.ai.title')}</h3>
      <p className="small muted">{t('topic.ai.intro')}</p>
      <details>
        <summary>{t('topic.ai.summary')}</summary>
        <div className="details-body stack">
          <fieldset className="ai-modes">
            <legend>{t('topic.ai.modesLegend')}</legend>
            {MODES.map((m) => (
              <label key={m} className="choice">
                <input type="radio" name="ai-mode" value={m} checked={mode === m} onChange={() => setMode(m)} />
                <span>
                  <strong>{t(`topic.ai.modes.${m}.label`)}</strong>{' '}
                  <span className="muted">· {t(`topic.ai.modes.${m}.description`)}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <TextArea
            label={t('topic.ai.output')}
            placeholder={t('topic.ai.outputPlaceholder')}
            rows={2}
            value={output}
            onChange={(e) => setOutput(e.target.value)}
          />
          <div className="ai-prompt">
            <div className="code-bar">
              <span className="code-lang ai-prompt-label">{t('topic.ai.promptLabel')}</span>
              <CopyButton text={prompt} label={t('topic.ai.copy')} />
            </div>
            <pre role="textbox" aria-readonly="true" aria-multiline="true" aria-label={t('topic.ai.promptAria')} tabIndex={0}>
              {prompt}
            </pre>
          </div>
          <p className="hint">
            {foundations ? t('topic.ai.foundationsHint') : t('topic.ai.appliedHint')}
          </p>

          <form className="stack" aria-label={t('topic.ai.recordForm')} onSubmit={record}>
            <p className="ai-step">{t('topic.ai.step2')}</p>
            <Select label={t('topic.ai.tool')} value={tool} onChange={(e) => setTool(e.target.value)}>
              {tools.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </Select>
            <TextArea
              label={t('topic.ai.excerpt')}
              placeholder={t('topic.ai.excerptPlaceholder')}
              required
              maxLength={1200}
              rows={3}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
            />
            <TextArea
              label={t('topic.ai.understood')}
              placeholder={t('topic.ai.understoodPlaceholder')}
              required
              maxLength={600}
              rows={2}
              value={understood}
              onChange={(e) => setUnderstood(e.target.value)}
            />
            <fieldset>
              <legend>{t('topic.ai.checkLegend')}</legend>
              {checklist(foundations).map((id) => (
                <label key={id} className="choice">
                  <input
                    type="checkbox"
                    checked={checked.includes(id)}
                    onChange={(e) => setChecked(e.target.checked ? [...checked, id] : checked.filter((c) => c !== id))}
                  />
                  <span>{t(`topic.ai.checklist.${id}`)}</span>
                </label>
              ))}
            </fieldset>
            <TextArea
              label={t('topic.ai.howVerified')}
              placeholder={t('topic.ai.howVerifiedPlaceholder')}
              maxLength={400}
              rows={2}
              value={howVerified}
              onChange={(e) => setHowVerified(e.target.value)}
            />
            {tooLong && (
              <p className="error" role="alert">
                {t('topic.ai.tooLong')}
              </p>
            )}
            <ErrorMessage error={update.error} />
            {update.isSuccess && <p className="success">{t('topic.ai.recorded')}</p>}
            <button type="submit" className="button-secondary" disabled={update.isPending}>
              {t('topic.ai.record')}
            </button>
          </form>
        </div>
      </details>
    </section>
  )
}
