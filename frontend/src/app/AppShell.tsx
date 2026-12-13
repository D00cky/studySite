import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { useContinue, useLogout, useMe } from '../api/queries'
import { useTheme } from '../lib/theme'
import { LanguageSwitch } from '../components/LanguageSwitch'
import { useT } from '../i18n'
import { FocusDock } from '../features/focus/FocusDock'
import { CommandPalette } from './CommandPalette'

// "Progresso" (onde estou) e "Histórico" (o que fiz) ficam curtos e sem o "Meu" em comum,
// para não se confundirem lado a lado. Rótulos em app.nav.* (i18n/messages/<idioma>/app.json).
const NAV = [
  { to: '/', label: 'home', end: true },
  { to: '/roadmap', label: 'roadmap' },
  { to: '/cursos', label: 'courses' },
  { to: '/recursos', label: 'resources' },
  { to: '/projetos', label: 'projects' },
  { to: '/linguagens', label: 'languages' },
  { to: '/progresso', label: 'progress' },
  { to: '/registro', label: 'log' },
  { to: '/time', label: 'team' },
  { to: '/como-estudamos', label: 'policies' },
]

export function AppShell() {
  const t = useT()
  const { data: me } = useMe()
  const logout = useLogout()
  const navigate = useNavigate()
  const { theme, toggle } = useTheme()
  const reviewsToGive = useContinue().data?.reviewsToGive ?? 0
  const [menuOpen, setMenuOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const returnFocus = useRef<HTMLElement | null>(null)

  function openPalette() {
    returnFocus.current = document.activeElement as HTMLElement | null
    setPaletteOpen(true)
  }

  function closePalette() {
    setPaletteOpen(false)
    returnFocus.current?.focus()
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        returnFocus.current = document.activeElement as HTMLElement | null
        setPaletteOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <a className="skip-link" href="#conteudo">
        {t('app.skipLink')}
      </a>
      <header className="site-header">
        <div className="header-inner">
          <NavLink to="/" className="brand" end>
            <span className="brand-mark" aria-hidden="true">
              §
            </span>
            <span className="brand-name">StudySite</span>
          </NavLink>
          <button type="button" className="button-quiet search-trigger" onClick={openPalette}>
            <span>{t('app.search')}</span>
            <kbd aria-hidden="true">Ctrl K</kbd>
          </button>
          <button
            type="button"
            className="button-quiet menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="menu-principal"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {t('app.menu')}
          </button>
          {/* No celular, o seletor de idioma abre o menu (no topo); no desktop fica junto da conta. */}
          <div className={menuOpen ? 'header-language open' : 'header-language'}>
            <LanguageSwitch />
          </div>
          <nav aria-label={t('app.nav.label')} id="menu-principal" className={menuOpen ? 'site-nav open' : 'site-nav'}>
            <ul className="nav-list">
              {NAV.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.end} onClick={() => setMenuOpen(false)}>
                    {t(`app.nav.${item.label}`)}
                    {item.to === '/time' && reviewsToGive > 0 && (
                      <>
                        {' '}
                        <span className="nav-count" aria-hidden="true">
                          {reviewsToGive}
                        </span>
                        <span className="visually-hidden">({t('app.nav.reviewsToGive', { count: reviewsToGive })})</span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <FocusDock />
          <div className="account">
            <button
              type="button"
              className="button-quiet theme-toggle"
              onClick={toggle}
              aria-label={t(theme === 'dark' ? 'app.theme.useLight' : 'app.theme.useDark')}
              title={t(theme === 'dark' ? 'app.theme.useLight' : 'app.theme.useDark')}
            >
              <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
            </button>
            {me && (
              <NavLink to="/progresso" className="account-name" title={t('app.account.progressTitle')}>
                {me.displayName}
              </NavLink>
            )}
            <button
              type="button"
              className="button-quiet"
              onClick={() => logout.mutate(undefined, { onSuccess: () => navigate('/entrar') })}
            >
              {t('app.account.signOut')}
            </button>
          </div>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1} className="page">
        <Outlet />
      </main>
      {paletteOpen && <CommandPalette onClose={closePalette} />}
    </>
  )
}
