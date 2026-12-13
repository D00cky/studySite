import type { RouteObject } from 'react-router'
import { LoginPage } from '../features/auth/LoginPage'
import { RegisterPage } from '../features/auth/RegisterPage'
import { HomePage } from '../features/home/HomePage'
import { AppShell } from './AppShell'
import { NotFoundPage } from './NotFoundPage'
import { RequireAuth } from './RequireAuth'
import { RouteEffects, type RouteHandle } from './RouteEffects'

// Páginas fora do caminho inicial carregam sob demanda, cada uma no seu chunk.
const page = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({ Component: (await load()).default })

// O título é uma chave do namespace app.routes; RouteEffects traduz no idioma da interface.
const title = (key: string): RouteHandle => ({ title: `app.routes.${key}` })

export const routes: RouteObject[] = [
  {
    element: <RouteEffects />,
    children: [
      { path: '/entrar', handle: title('signIn'), element: <LoginPage /> },
      { path: '/cadastro', handle: title('register'), element: <RegisterPage /> },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, handle: title('home'), element: <HomePage /> },
              { path: 'roadmap', handle: title('roadmap'), lazy: page(() => import('../features/roadmap/RoadmapPage').then((m) => ({ default: m.RoadmapPage }))) },
              { path: 'cursos', handle: title('courses'), lazy: page(() => import('../features/courses/CoursesPage').then((m) => ({ default: m.CoursesPage }))) },
              { path: 'topicos/:topicId', handle: title('topic'), lazy: page(() => import('../features/topic/TopicPage').then((m) => ({ default: m.TopicPage }))) },
              { path: 'revisoes/:reviewId', handle: title('review'), lazy: page(() => import('../features/review/ReviewPage').then((m) => ({ default: m.ReviewPage }))) },
              { path: 'time', handle: title('team'), lazy: page(() => import('../features/team/TeamPage').then((m) => ({ default: m.TeamPage }))) },
              { path: 'recursos', handle: title('resources'), lazy: page(() => import('../features/resources/ResourcesPage').then((m) => ({ default: m.ResourcesPage }))) },
              { path: 'projetos', handle: title('projects'), lazy: page(() => import('../features/projects/ProjectsPage').then((m) => ({ default: m.ProjectsPage }))) },
              { path: 'linguagens', handle: title('languages'), lazy: page(() => import('../features/languages/LanguagesPage').then((m) => ({ default: m.LanguagesPage }))) },
              { path: 'linguagens/:lang', handle: title('languageTrack'), lazy: page(() => import('../features/languages/LanguageTrackPage').then((m) => ({ default: m.LanguageTrackPage }))) },
              {
                path: 'linguagens/conceitos/:conceptId',
                handle: title('concept'),
                lazy: page(() => import('../features/languages/ConceptComparePage').then((m) => ({ default: m.ConceptComparePage }))),
              },
              { path: 'projetos/:projectId', handle: title('project'), lazy: page(() => import('../features/projects/ProjectPage').then((m) => ({ default: m.ProjectPage }))) },
              {
                path: 'projetos-do-grupo/:groupProjectId',
                handle: title('groupProject'),
                lazy: page(() => import('../features/projects/GroupProjectPage').then((m) => ({ default: m.GroupProjectPage }))),
              },
              { path: 'progresso', handle: title('progress'), lazy: page(() => import('../features/progress/ProgressPage').then((m) => ({ default: m.ProgressPage }))) },
              { path: 'registro', handle: title('log'), lazy: page(() => import('../features/log/LogPage').then((m) => ({ default: m.LogPage }))) },
              { path: 'como-estudamos', handle: title('policies'), lazy: page(() => import('../features/policies/PoliciesPage').then((m) => ({ default: m.PoliciesPage }))) },
              { path: 'sessoes/:sessionId', handle: title('teamSession'), lazy: page(() => import('../features/team/TeamSessionPage').then((m) => ({ default: m.TeamSessionPage }))) },
              { path: '*', handle: title('notFound'), element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
]
