import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useRegister } from '../../api/queries'
import { TextField } from '../../components/Field'
import { LanguageSwitch } from '../../components/LanguageSwitch'
import { ErrorMessage } from '../../components/Status'
import { useLocale, useT } from '../../i18n'

export function RegisterPage() {
  const t = useT()
  const { locale } = useLocale()
  const register = useRegister()
  const navigate = useNavigate()
  const [form, setForm] = useState({ displayName: '', email: '', password: '' })

  function submit(e: FormEvent) {
    e.preventDefault()
    // O idioma da tela vira o idioma do perfil.
    register.mutate({ ...form, locale }, { onSuccess: () => navigate('/', { replace: true }) })
  }

  return (
    <main id="conteudo" tabIndex={-1} className="auth-page">
      <div className="auth-card">
        <div className="auth-top">
          <p className="eyebrow">{t('auth.tagline')}</p>
          <LanguageSwitch />
        </div>
        <h1>{t('auth.register.title')}</h1>
        <form onSubmit={submit} className="stack">
          <TextField
            label={t('auth.field.name')}
            autoComplete="name"
            required
            maxLength={80}
            value={form.displayName}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })}
          />
          <TextField
            label={t('auth.field.email')}
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <TextField
            label={t('auth.field.password')}
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            hint={t('auth.field.passwordHint')}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <ErrorMessage error={register.error} overrides={{ 409: t('auth.register.emailTaken') }} />
          <button type="submit" className="button-block" disabled={register.isPending}>
            {t('auth.register.submit')}
          </button>
        </form>
        <p>
          {t('auth.register.haveAccount')} <Link to="/entrar">{t('auth.register.signIn')}</Link>
        </p>
      </div>
    </main>
  )
}
