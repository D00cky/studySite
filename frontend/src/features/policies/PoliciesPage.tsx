import { Fragment } from 'react'
import { usePolicies } from '../../api/queries'
import { ErrorMessage, Loading } from '../../components/Status'
import { useT } from '../../i18n'

export function PoliciesPage() {
  const { data, error, isPending } = usePolicies()
  const t = useT()
  if (isPending) return <Loading />
  if (error) return <ErrorMessage error={error} />
  return (
    <div className="prose">
      <h1>{t('policies.title')}</h1>

      <section aria-labelledby="loop-title">
        <h2 id="loop-title">{t('policies.loop')}</h2>
        <ol>
          {data.learningLoop.map((s) => (
            <li key={s.id}>
              <strong>{s.title}.</strong> {s.description}
            </li>
          ))}
        </ol>
      </section>

      {data.practiceMethod && (
        <section id="pratica" aria-labelledby="practice-method-title">
          <h2 id="practice-method-title">{data.practiceMethod.title}</h2>
          <p>{data.practiceMethod.summary}</p>
          <ol>
            {data.practiceMethod.steps.map((s) => (
              <li key={s.id}>
                <strong>{s.title}</strong> — {s.description}
              </li>
            ))}
          </ol>
          <h3>{t('policies.origin')}</h3>
          <ul className="quote-list">
            {data.practiceMethod.sources.map((src) => (
              <li key={src.url}>
                <blockquote>“{src.quote}”</blockquote>
                <a href={src.url} target="_blank" rel="noopener noreferrer">
                  {src.title}
                </a>
              </li>
            ))}
          </ul>
          <h3>{t('policies.caveats')}</h3>
          <ul>
            {data.practiceMethod.caveats.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="records-title">
        <h2 id="records-title">{t('policies.records')}</h2>
        <ul>
          {data.recordKinds.map((k) => (
            <li key={k}>{k}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ai-title">
        <h2 id="ai-title">{t('policies.ai')}</h2>
        {data.aiPolicy.map((phase) => (
          <div key={phase.id}>
            <h3>{phase.title}</h3>
            <ul>
              {phase.allowed.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
            <p className="muted small policy-label">{t('policies.agreements')}</p>
            <ul>
              {phase.expectations.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section aria-labelledby="modes-title">
        <h2 id="modes-title">{t('policies.routine.title')}</h2>
        <p>{t('policies.routine.intro')}</p>
        <dl className="kv">
          {data.weeklyModes.map((m) => (
            <Fragment key={m.id}>
              <dt>{m.title}</dt>
              <dd>
                {m.time}. {m.description}
                {!m.completesMilestones && ` ${t('policies.routine.noMilestones')}`}
              </dd>
            </Fragment>
          ))}
        </dl>
        <h3>{t('policies.routine.session')}</h3>
        <ol>
          {data.sessionTemplate.map((s) => (
            <li key={s.title}>
              <strong>{s.title}</strong> {t('policies.routine.minutes', { minutes: s.minutes })} — {s.description}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="roles-title">
        <h2 id="roles-title">{t('policies.roles')}</h2>
        <ul>
          {data.sessionRoles.map((r) => (
            <li key={r.id}>
              <strong>{r.title}:</strong> {r.description}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="levels-title">
        <h2 id="levels-title">{t('policies.levels')}</h2>
        <ol start={0}>
          {data.selfAssessmentLevels.map((l) => (
            <li key={l.level}>
              <strong>{l.title}</strong>
              {l.description && <> — {l.description}</>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
