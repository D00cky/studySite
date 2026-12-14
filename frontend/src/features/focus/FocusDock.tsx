import { useEffect, useRef, useState } from 'react'
import { Link, useMatch } from 'react-router'
import { useCurrentFocus, useStartFocus, useUpdateFocus } from '../../api/queries'
import type { FocusBlock } from '../../api/types'
import { ErrorMessage } from '../../components/Status'
import { useT } from '../../i18n'
import { useTopicTitles } from '../../lib/useTopicTitles'

const DURATIONS = [15, 20, 25, 40, 50]
const LAST_KEY = 'studysite-focus-minutes'
const SOUND_KEY = 'studysite-focus-sound'

function stored(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback // localStorage pode falhar (modo privado)
  }
}

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // preferência só desta visita
  }
}

const clock = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

const endsAt = (b: FocusBlock) => new Date(b.startedAt).getTime() + b.plannedMinutes * 60_000

/** Um "plim" curto ao fim do bloco, gerado na hora (sem arquivo de áudio). */
function chime() {
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.15, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.8)
  } catch {
    // sem áudio disponível
  }
}

// O aviso guarda a chave e o número, não o texto: assim acompanha uma troca de idioma.
type Notice = { key: string; count?: number; next: 'break' | 'focus' }

/**
 * Pomodoro no cabeçalho fixo, presente em todas as páginas: parado é um botão; rodando,
 * escolhendo a duração ou avisando o fim, vira uma faixa do cabeçalho. Nunca flutua sobre
 * o conteúdo. O servidor guarda o
 * bloco (começo e duração), então ele sobrevive a navegação, recarga e outra aba.
 * Parar antes da hora conta o tempo feito: 20 ou 40 minutos valem igual.
 */
export function FocusDock() {
  const t = useT()
  const { data: current } = useCurrentFocus()
  const start = useStartFocus()
  const update = useUpdateFocus()
  const topicTitle = useTopicTitles()
  const topicId = useMatch('/topicos/:topicId')?.params.topicId
  const [now, setNow] = useState(() => Date.now())
  const [picking, setPicking] = useState(false)
  const [minutes, setMinutes] = useState(() => Number(stored(LAST_KEY, '25')) || 25)
  const [sound, setSound] = useState(() => stored(SOUND_KEY, 'on') === 'on')
  const [notice, setNotice] = useState<Notice | null>(null)
  const ending = useRef<string | null>(null)

  useEffect(() => {
    if (!current) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [current])

  const remaining = current ? endsAt(current) - now : 0

  // Fim do tempo: encerra no servidor uma única vez e oferece o próximo passo.
  useEffect(() => {
    if (!current || remaining > 0 || ending.current === current.id) return
    ending.current = current.id
    update.mutate(
      { id: current.id, end: true },
      {
        onSuccess: () => {
          if (sound) chime()
          setNotice(
            current.kind === 'focus'
              ? { key: 'focus.notice.focusDone', count: current.plannedMinutes, next: 'break' }
              : { key: 'focus.notice.breakDone', next: 'focus' },
          )
        },
      },
    )
  }, [current, remaining, update, sound])

  // Tempo restante no título da aba, para acompanhar de outra janela.
  useEffect(() => {
    if (!current) return
    const original = document.title
    document.title = t('focus.tabTitle', { time: clock(remaining), kind: t(`focus.kind.${current.kind}`) })
    return () => {
      document.title = original
    }
  }, [current, remaining, t])

  function begin(kind: FocusBlock['kind'], planned: number) {
    if (kind === 'focus') store(LAST_KEY, String(planned))
    setNotice(null)
    setPicking(false)
    start.mutate({ kind, plannedMinutes: planned, ...(kind === 'focus' && topicId ? { topicId } : {}) })
  }

  function stop(block: FocusBlock) {
    ending.current = block.id
    const done = Math.min(block.plannedMinutes, Math.floor((now - new Date(block.startedAt).getTime()) / 60_000))
    update.mutate(
      { id: block.id, end: true },
      {
        onSuccess: () =>
          setNotice(
            block.kind === 'focus'
              ? { key: 'focus.notice.focusStopped', count: done, next: 'break' }
              : { key: 'focus.notice.breakStopped', next: 'focus' },
          ),
      },
    )
  }

  function toggleSound() {
    store(SOUND_KEY, sound ? 'off' : 'on')
    setSound(!sound)
  }

  const running = current && remaining > 0
  const progress = current ? 1 - remaining / (current.plannedMinutes * 60_000) : 0
  // A barra é um <progress> estilizado (sem style inline); em décimos de por cento.
  const progressValue = Math.round(Math.min(1, Math.max(0, progress)) * 1000)

  return (
    <section
      className={`focus-dock ${running ? 'running' : picking ? 'picking' : notice ? 'noticing' : 'idle'}${current?.kind === 'break' ? ' on-break' : ''}`}
      aria-label="Pomodoro"
    >
      {/* Montada enquanto há bloco ou aviso: precisa existir antes do texto para o leitor de
          tela anunciar o fim. Parado e sem aviso, não fica uma região vazia em toda página. */}
      {(current || notice) && (
        <div role="status" className="focus-status">
          {notice && <p className="success">{t(notice.key, notice.count === undefined ? {} : { count: notice.count })}</p>}
        </div>
      )}
      {running ? (
        <div className="focus-running">
          <div className="focus-head">
            <span className="focus-kind">{t(`focus.kind.${current.kind}`)}</span>
            <span className="focus-time">{clock(remaining)}</span>
          </div>
          <progress className="focus-bar" max={1000} value={progressValue} aria-hidden="true" />
          {/* O som vale para o fim deste bloco: fica aqui, e não no picker, para a faixa de
              escolha caber numa linha curta no celular. Ao lado do relógio, não ocupa linha. */}
          <button
            type="button"
            className="button-quiet focus-sound"
            aria-pressed={sound}
            aria-label={t('focus.sound.label')}
            onClick={toggleSound}
          >
            <span>
              {t('focus.sound.short')}
              <span className="focus-sound-rest">{t('focus.sound.rest')}</span>
            </span>
          </button>
          {current.topicId && <p className="focus-topic">{topicTitle(current.topicId)}</p>}
          <div className="focus-actions">
            <button
              type="button"
              className="button-quiet"
              disabled={update.isPending || current.plannedMinutes + 5 > 180}
              onClick={() => update.mutate({ id: current.id, plannedMinutes: current.plannedMinutes + 5 })}
            >
              {t('focus.extend')}
            </button>
            <button type="button" className="button-quiet" disabled={update.isPending} onClick={() => stop(current)}>
              {t('focus.stop')}
            </button>
          </div>
        </div>
      ) : picking ? (
        <div className="focus-picker">
          <fieldset>
            <legend>{t('focus.picker.legend')}</legend>
            <div className="focus-durations">
              {DURATIONS.map((d) => (
                <label key={d} className="focus-duration">
                  <input type="radio" name="focus-minutes" checked={minutes === d} onChange={() => setMinutes(d)} />
                  <span>{t('focus.picker.minutes', { count: d })}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="focus-hint">
            {topicId ? t('focus.picker.linkedTo', { title: topicTitle(topicId) }) : t('focus.picker.noTopic')}
          </p>
          <div className="focus-actions">
            <button type="button" onClick={() => begin('focus', minutes)} disabled={start.isPending}>
              {t('focus.picker.begin')}
            </button>
            <button type="button" className="button-quiet" onClick={() => setPicking(false)}>
              {t('focus.picker.cancel')}
            </button>
          </div>
        </div>
      ) : (
        <div className="focus-idle">
          {notice && (
            <div className="focus-notice">
              <div className="focus-actions">
                {notice.next === 'break' ? (
                  <button type="button" className="button-quiet" onClick={() => begin('break', 5)}>
                    {t('focus.next.break')}
                  </button>
                ) : null}
                <button type="button" className="button-quiet" onClick={() => begin('focus', minutes)}>
                  {notice.next === 'break' ? t('focus.next.oneMore') : t('focus.next.backToFocus')}
                </button>
                {notice.next === 'break' && (
                  // A nota de retomada é da sessão de estudo, que fica na home (âncora #sessao).
                  <Link to="/#sessao" className="button button-quiet" onClick={() => setNotice(null)}>
                    {t('focus.next.restartNote')}
                  </Link>
                )}
                <button type="button" className="button-quiet focus-dismiss" aria-label={t('focus.next.dismiss')} onClick={() => setNotice(null)}>
                  <span aria-hidden="true">×</span>
                </button>
              </div>
            </div>
          )}
          {!notice && (
            // Parado, é um botão compacto na primeira linha do cabeçalho ("Foco" em telas estreitas).
            <button type="button" className="button-quiet focus-start" aria-label={t('focus.start.label')} onClick={() => setPicking(true)}>
              <span>
                <span className="focus-start-verb">{t('focus.start.verb')} </span>
                {t('focus.start.noun')}
              </span>
            </button>
          )}
        </div>
      )}
      <ErrorMessage error={start.error ?? update.error} />
    </section>
  )
}
