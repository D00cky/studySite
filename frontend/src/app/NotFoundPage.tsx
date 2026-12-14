import { Link, useLocation } from 'react-router'
import { useT } from '../i18n'

export function NotFoundPage() {
  const t = useT()
  const { pathname } = useLocation()
  return (
    <section className="panel not-found" aria-labelledby="not-found-title">
      <h1 id="not-found-title">{t('app.notFound.title')}</h1>
      <p className="muted">{t.rich('app.notFound.body', { path: <code>{decodeURI(pathname)}</code> })}</p>
      <p className="row">
        <Link to="/" className="button">
          {t('app.notFound.home')}
        </Link>
        <Link to="/roadmap" className="button button-secondary">
          {t('app.notFound.roadmap')}
        </Link>
      </p>
    </section>
  )
}
