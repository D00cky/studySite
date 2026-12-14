import { useEffect, useRef, useState } from 'react'
import type { Resource } from '../api/types'
import { useT } from '../i18n'
import { useLabels } from '../lib/labels'
import { formatTimestamp, youtubeId, youtubeStart } from '../lib/youtube'

/**
 * Vídeos da lição. O player do YouTube (domínio nocookie) só é carregado quando a
 * pessoa clica — a página não chama o YouTube antes disso, exceto pela miniatura.
 */
export function VideoList({ videos }: { videos: Resource[] }) {
  return (
    <ul className="video-grid">
      {videos.map((v) => (
        <li key={v.id}>
          <VideoCard video={v} />
        </li>
      ))}
    </ul>
  )
}

function VideoCard({ video }: { video: Resource }) {
  const t = useT()
  const labels = useLabels()
  const [playing, setPlaying] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  // O botão de play some ao trocar pelo player; o foco segue para o iframe em vez de cair no body.
  useEffect(() => {
    if (playing) frame.current?.focus()
  }, [playing])
  const id = youtubeId(video.url)
  const start = youtubeStart(video.url)
  return (
    <article className="video-card">
      <div className="video-frame">
        {id && playing ? (
          <iframe
            ref={frame}
            src={`https://www.youtube-nocookie.com/embed/${id}?${start ? `start=${start}&` : ''}autoplay=1`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : id ? (
          <button type="button" className="video-facade" onClick={() => setPlaying(true)} aria-label={t('common.video.watch', { title: video.title })}>
            <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
            <span className="video-play" aria-hidden="true">
              ▶
            </span>
          </button>
        ) : (
          <a className="video-facade video-external" href={video.url} target="_blank" rel="noopener noreferrer">
            <span className="video-play" aria-hidden="true">
              ▶
            </span>
            <span className="visually-hidden">
              {video.title} {t('common.newTab')}
            </span>
          </a>
        )}
      </div>
      <div className="video-meta">
        <strong>{video.title}</strong>
        <span className="muted small">{video.author}</span>
        {start !== null && <span className="video-start">{t('common.video.startsAt', { time: formatTimestamp(start) })}</span>}
        {video.section && video.section !== video.title && <span className="small">{video.section}</span>}
        <span className="small">
          {labels.language[video.language]} ·{' '}
          <a href={video.url} target="_blank" rel="noopener noreferrer">
            {id ? t('common.video.openYoutube') : t('common.video.open')}
            <span className="visually-hidden"> {t('common.newTab')}</span>
          </a>
        </span>
      </div>
    </article>
  )
}
