// Partes comuns aos handlers dos testes (src/test/handlers.ts) e do modo mock no navegador.
import { http, HttpResponse } from 'msw'

/** CSRF falso: grava o cookie XSRF-TOKEN, que o client.ts devolve no cabeçalho X-XSRF-TOKEN. */
export function csrfHandler() {
  return http.get('/api/auth/csrf', () => {
    document.cookie = 'XSRF-TOKEN=t; path=/'
    return HttpResponse.json({ headerName: 'X-XSRF-TOKEN', token: 't' })
  })
}
