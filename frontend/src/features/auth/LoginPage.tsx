import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useLogin } from '../../api/queries'
import { TextField } from '../../components/Field'
import { LanguageSwitch } from '../../components/LanguageSwitch'
import { ErrorMessage } from '../../components/Status'
import { useLocale, useT } from '../../i18n'

export function LoginPage() {
  const t = useT()
  const { locale } = useLocale()
  // Idioma ao abrir a tela; se a pessoa trocar aqui, o perfil passa a esse idioma ao entrar.
  const [initialLocale] = useState(locale)
  const login = useLogin()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    login.mutate({ email, password, locale: locale !== initialLocale ? locale : undefined }, { onSuccess: () => navigate(from, { replace: true }) })
  }

  return (
    <main id="conteudo" tabIndex={-1} className="auth-page">
      <div className="auth-card">
        <div className="auth-top">
          <p className="eyebrow">{t('auth.tagline')}</p>
          <LanguageSwitch />
        </div>
        <h1>{t('auth.login.title')}</h1>
        <p className="muted">{t('auth.login.intro')}</p>
        <form onSubmit={submit} className="stack">
          <TextField label={t('auth.field.email')} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextField
            label={t('auth.field.password')}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <ErrorMessage error={login.error} overrides={{ 401: t('auth.login.wrongCredentials') }} />
          <button type="submit" className="button-block" disabled={login.isPending}>
            {t('auth.login.submit')}
          </button>
        </form>
        <p>
          {t('auth.login.firstTime')} <Link to="/cadastro">{t('auth.login.register')}</Link>
        </p>
      </div>
    </main>
  )
}
