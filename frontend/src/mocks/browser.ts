// Modo mock no navegador (npm run dev:mock): a API inteira é respondida pelo MSW a partir
// do cenário escolhido, sem backend. Só é importado dinamicamente por main.tsx quando
// import.meta.env.MODE === 'mock', então não entra no build de produção.
import { setupWorker } from 'msw/browser'
import { mockHandlers } from './handlers'
import { createMockState, pickScenario, SCENARIOS } from './scenarios'

export async function startMockWorker() {
  const scenario = pickScenario(window.location.search, window.localStorage)
  const worker = setupWorker(...mockHandlers(createMockState(scenario)))
  await worker.start({
    quiet: true,
    // Rotas fora de /api (módulos do Vite, fontes, HMR) seguem para a rede normalmente;
    // uma chamada de API sem handler é bug do mock e aparece no console.
    onUnhandledFrame: ({ frame, defaults }) => {
      const request = (frame.data as { request?: Request } | undefined)?.request
      if (request && new URL(request.url).pathname.startsWith('/api/')) defaults.warn()
    },
  })
  console.info(
    `[StudySite mock] cenário "${scenario}". Troque com ?cenario=${SCENARIOS.join('|')} (fica salvo no localStorage).`,
  )
}
