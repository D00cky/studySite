import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { useClaimReview, useCloseReview, useGiveFeedback, useMe, useReviewThread } from '../../api/queries'
import type { ReviewThread, Verdict } from '../../api/types'
import { Markdown } from '../../components/Markdown'
import { MarkdownEditor } from '../../components/MarkdownEditor'
import { ErrorMessage, Loading } from '../../components/Status'
import { useT } from '../../i18n'
import { useDates } from '../../lib/format'
import { useLabels } from '../../lib/labels'
import { useTopicTitles } from '../../lib/useTopicTitles'
import { ReviewStatusTag, VerdictTag } from './ReviewTag'

export function ReviewPage() {
  const t = useT()
  const L = useLabels()
  const { dateTime: formatDateTime } = useDates()
  const { reviewId = '' } = useParams()
  const { data, error, isPending } = useReviewThread(reviewId)
  useDocumentTitle(data && t('review.documentTitle', { title: data.evidence.title }))
  const { data: me } = useMe()
  const claim = useClaimReview()
  const topicTitle = useTopicTitles()

  if (isPending) return <Loading />
  if (error) return <ErrorMessage error={error} />
  const { request, evidence, feedback } = data
  const isRequester = me?.id === request.requesterId
  const isMentor = me?.groups.some((g) => g.id === request.groupId && g.role === 'mentor')
  const finished = request.status === 'closed'

  return (
    <div className="prose">
      <p className="muted small">
        <Link to="/time">{t('review.breadcrumb.team')}</Link> / {t('review.breadcrumb.review')}
      </p>
      <h1>{evidence.title}</h1>
      <p className="row">
        <ReviewStatusTag status={request.status} />
        <span className="muted small">
          {t('review.requestedBy', { name: request.requesterName, date: formatDateTime(request.createdAt) })}
          {request.topicId && (
            <>
              {' '}
              · <Link to={`/topicos/${request.topicId}`}>{topicTitle(request.topicId)}</Link>
            </>
          )}
        </span>
      </p>
      {request.reviewerName ? (
        <p className="small">{t('review.reviewer', { name: request.reviewerName })}</p>
      ) : (
        !isRequester &&
        !finished && (
          <button type="button" className="button-secondary" onClick={() => claim.mutate({ id: request.id, body: undefined })}>
            {t('review.claim')}
          </button>
        )
      )}
      <ErrorMessage error={claim.error} />

      {request.question && (
        <section className="callout review-question" aria-label={t('review.question.label')}>
          <strong>{t('review.question.prefix')}</strong> {request.question}
        </section>
      )}

      <section aria-labelledby="evidence-title">
        <h2 id="evidence-title">{t('review.evidence.title')}</h2>
        {evidence.url && (
          <p>
            <a href={evidence.url} target="_blank" rel="noopener noreferrer">
              {evidence.url}
            </a>
          </p>
        )}
        {evidence.body && <Markdown text={evidence.body} />}
        {evidence.aiAssistance && (
          <p className="small">
            <span className="muted">{t('review.evidence.aiAssistance')}</span> {evidence.aiAssistance}
          </p>
        )}
      </section>

      <section aria-labelledby="feedback-title">
        <h2 id="feedback-title">{t('review.feedback.title')}</h2>
        {feedback.length === 0 ? (
          <p className="muted">{t('review.feedback.empty')}</p>
        ) : (
          <ol className="list-plain">
            {feedback.map((f) => (
              <li key={f.id}>
                <div className="row small">
                  <strong>{f.authorName}</strong>
                  <span className="muted">{L.role[f.authorRole]}</span>
                  <VerdictTag verdict={f.verdict} />
                  <span className="muted">{formatDateTime(f.createdAt)}</span>
                </div>
                <Markdown text={f.body} />
              </li>
            ))}
          </ol>
        )}
      </section>

      {finished ? (
        <p className="muted">{t('review.closed')}</p>
      ) : (
        <FeedbackForm thread={data} isRequester={isRequester} />
      )}

      {!finished && (isRequester || isMentor) && <CloseRequest id={request.id} />}
    </div>
  )
}

function FeedbackForm({ thread, isRequester }: { thread: ReviewThread; isRequester: boolean }) {
  const t = useT()
  const give = useGiveFeedback()
  const [verdict, setVerdict] = useState<Verdict>('comment')
  const [body, setBody] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    give.mutate({ id: thread.request.id, body: { verdict: isRequester ? 'comment' : verdict, body } }, { onSuccess: () => setBody('') })
  }

  return (
    <form onSubmit={submit} className="panel stack review-feedback-form" aria-labelledby="give-feedback-title">
      <h2 id="give-feedback-title">{isRequester ? t('review.form.reply') : t('review.form.give')}</h2>
      {isRequester ? (
        <p className="hint">{t('review.form.requesterHint')}</p>
      ) : (
        <fieldset>
          <legend>{t('review.form.verdict')}</legend>
          {(['comment', 'changes_requested', 'accepted'] as const).map((v) => (
            <label key={v} className="choice">
              <input type="radio" name="verdict" checked={verdict === v} onChange={() => setVerdict(v)} />
              <span>{t(`review.form.verdicts.${v}`)}</span>
            </label>
          ))}
          <p className="hint">{t('review.form.reviewerHint')}</p>
        </fieldset>
      )}
      <MarkdownEditor label={t('review.form.label')} placeholder={t('review.form.placeholder')} required rows={5} value={body} onChange={setBody} />
      <ErrorMessage error={give.error} />
      <button type="submit" disabled={give.isPending}>
        {isRequester ? t('review.form.reply') : t('review.form.send')}
      </button>
    </form>
  )
}

/**
 * Encerrar é irreversível para a conversa, então pede confirmação inline antes do POST.
 * Fica numa região própria, separada de "Enviar feedback", para não ser clicado por engano.
 */
function CloseRequest({ id }: { id: string }) {
  const t = useT()
  const close = useCloseReview()
  const [confirming, setConfirming] = useState(false)
  const openRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef(false)

  // Foco vai para a opção segura (Cancelar) e volta ao botão de origem quando cancela.
  useEffect(() => {
    if (confirming) cancelRef.current?.focus()
    else if (returnFocus.current) {
      returnFocus.current = false
      openRef.current?.focus()
    }
  }, [confirming])

  function cancel() {
    returnFocus.current = true
    setConfirming(false)
  }

  return (
    <section className="review-close" aria-labelledby="close-title">
      <h2 id="close-title" className="review-close-title">
        {t('review.close.title')}
      </h2>
      {confirming ? (
        <div className="review-close-confirm" role="group" aria-labelledby="close-confirm-text">
          <p id="close-confirm-text">
            {t('review.close.confirmText')}
          </p>
          <div className="row">
            <button type="button" className="button-secondary" disabled={close.isPending} onClick={() => close.mutate({ id, body: undefined })}>
              {t('review.close.confirm')}
            </button>
            <button ref={cancelRef} type="button" className="button-quiet" onClick={cancel}>
              {t('review.close.cancel')}
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="hint">{t('review.close.hint')}</p>
          <button ref={openRef} type="button" className="button-quiet" onClick={() => setConfirming(true)}>
            {t('review.close.action')}
          </button>
        </>
      )}
      <ErrorMessage error={close.error} />
    </section>
  )
}
