# i18n da interface

Módulo próprio, sem dependência: `Intl` + JSON por namespace. Idiomas: `pt-BR` (padrão e fallback) e `en`.

## Onde ficam as mensagens

`messages/<idioma>/<namespace>.json`, um namespace por feature (`app` = shell, `common` = componentes
compartilhados, e `auth`, `home`, `topic`, `focus`...). Cada lote edita só o namespace da sua feature.
Novo namespace = criar o arquivo nos **dois** idiomas (o Vite carrega por glob, sem registrar nada).

Chaves em inglês, camelCase, aninhadas por bloco:

```json
{ "summary": { "title": "Resumo", "minutes_one": "{count} minuto", "minutes_other": "{count} minutos" } }
```

- Plural: sufixos de `Intl.PluralRules` (`_one`, `_other`; `_other` é obrigatório) e a variável `count`.
- Placeholders `{nome}`; números entram formatados no idioma (`1.200` / `1,200`).
- Light markdown no valor só renderizado por `<InlineMarkdown text={t('...')} />`.
- Termos técnicos ficam em inglês também no pt-BR, como no resto do produto.

`catalog.test.ts` exige as mesmas chaves e os mesmos placeholders nos dois idiomas, `_other` junto de
`_one` e nenhum valor vazio. Chave ausente no `en` cai no pt-BR; ausente em tudo aparece como a própria chave.

## Uso

```tsx
import { useFormat, useLocale, useT } from '../../i18n'

const t = useT()
t('home.summary.title')                       // "Resumo"
t('home.summary.minutes', { count: 3 })       // "3 minutos"
t.rich('app.notFound.body', { path: <code>{p}</code> })  // {var} como elemento React
const { locale, setLocale } = useLocale()     // setLocale grava no perfil (PATCH /api/auth/me) se houver login
const f = useFormat()                         // f.date(d, opts), f.number(n), f.relative(-2, 'day'), f.list([...])
```

Nada de concatenar frases (`t('a') + n + t('b')`): a ordem muda entre idiomas, use placeholders.

## Testes

Testes continuam em pt-BR (o setup fixa `navigator.language`), então os existentes não mudam. Para
testar em inglês, com login: `server.use(...signedIn({ locale: 'en' }))`; sem login:
`localStorage.setItem('studysite-locale', 'en')` (limpe no `afterEach`). Consulte por role e nome
acessível no idioma esperado. Ver `i18n.test.tsx`.
