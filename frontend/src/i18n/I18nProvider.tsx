import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { setRequestLocale } from '../api/client'
import { useMe, useUpdateProfile } from '../api/queries'
import { I18nContext } from './context'
import { detectLocale, isLocale, storeLocale, type Locale } from './locales'

/**
 * Idioma da interface. Com login vale `me.locale`; sem login, a escolha salva neste navegador
 * e depois `navigator.language`. Mantém `<html lang>` em dia. Precisa do QueryClientProvider.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const { data: me } = useMe()
  const update = useUpdateProfile()
  const meLocale = isLocale(me?.locale) ? me.locale : null

  // Escolha local (sem login). Ao entrar, segue o perfil, para continuar nele depois de sair.
  const [chosen, setChosen] = useState<Locale>(detectLocale)
  const [seenMeLocale, setSeenMeLocale] = useState(meLocale)
  if (meLocale !== seenMeLocale) {
    setSeenMeLocale(meLocale)
    if (meLocale) setChosen(meLocale)
  }
  // Troca otimista enquanto o PATCH não volta.
  const [pending, setPending] = useState<Locale | null>(null)
  const locale = pending ?? meLocale ?? chosen

  // Accept-Language das requisições (api/client). Efeito de layout: roda antes dos efeitos
  // passivos em que as queries dos filhos buscam, então a primeira busca já sai no idioma certo.
  useLayoutEffect(() => {
    setRequestLocale(locale)
  }, [locale])

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  useEffect(() => {
    if (meLocale) storeLocale(meLocale)
  }, [meLocale])

  const signedIn = me !== undefined
  const { mutate } = update
  const setLocale = useCallback(
    (next: Locale) => {
      if (next === locale) return
      storeLocale(next)
      setRequestLocale(next)
      setChosen(next)
      // Conteúdo do currículo depende do idioma (?lang=, lote F5): buscar de novo.
      void qc.invalidateQueries({ queryKey: ['curriculum'] })
      if (!signedIn) return
      setPending(next)
      mutate(
        { locale: next },
        {
          onSettled: () => setPending(null),
          // Falhou: volta ao idioma do perfil, também neste navegador.
          onError: () => {
            if (meLocale) {
              storeLocale(meLocale)
              setChosen(meLocale)
            }
          },
        },
      )
    },
    [locale, meLocale, signedIn, mutate, qc],
  )

  const switching = pending !== null
  const value = useMemo(() => ({ locale, setLocale, switching }), [locale, setLocale, switching])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
