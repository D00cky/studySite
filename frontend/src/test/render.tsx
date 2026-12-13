import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '../app/routes'
import type { ReactElement } from 'react'
import { I18nProvider, type Locale } from '../i18n'
import { I18nContext } from '../i18n/context'

/** Renderiza o app inteiro numa rota, com cache limpo e sem retries. */
export function renderApp(path = '/') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const user = userEvent.setup()
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  )
  return { ...utils, user, router, queryClient }
}

/** Renderiza um componente isolado num idioma (sem app, sem rede). */
export function renderIn(locale: Locale, ui: ReactElement) {
  return render(<I18nContext.Provider value={{ locale, setLocale: () => {} }}>{ui}</I18nContext.Provider>)
}
