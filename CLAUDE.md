# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

StudySite: a team platform for studying CS/software engineering (roadmap, curated resources, mechanism-focused projects, individual learning records, peer/mentor reviews). Java/Spring Boot backend in `backend/`, React SPA in `frontend/`. User-facing text and content are **Brazilian Portuguese**, but technical terms stay in English. Code identifiers are English, and code comments are Portuguese.

**Decision (2026-12-13): this v1 (`backend/` + `frontend/` + `content/*.yaml`) is the product line.** Codex built a static, backend-less "v2" that the user rejected (visual/UX, architecture, content and code). It is archived, together with Codex's `HANDOFF-CLAUDE.md`, on branch `archive/v2-codex` (`git show archive/v2-codex:v2/...`). Use it only as a source of ideas or content to port after review, never as architecture to copy. The product goals in that handoff came from the user and still apply: a personal study dashboard (where am I, what I studied, what's missing, the next step), CS/SE/Cybersecurity areas with Red and Blue Team kept separate, per-language tracks, and PT-BR + English.

**Agent team** (`.claude/agents/`): `cto` (plans and sequences work, doesn't code), `backend-dev`, `frontend-dev`, `ui-ux`, `qa` (verifies and runs gates), `content-curator` (content/*.yaml, link verification). For non-trivial work: cto plan → devs implement test-first → ui-ux review for UI → qa sign-off.

## Workflow: TDD

Every new feature, adjustment or implementation follows TDD (team decision):
1. **Red:** first write a test that expresses the new behavior or reproduces the bug, run it, and confirm it fails for the expected reason.
2. **Green:** write the minimum code that makes it pass.
3. **Refactor:** clean up with the whole suite green.

Pick the test that matches the change:
- Endpoint or authorization rule → a new case in the `*IntegrationTest` classes.
- Content or validator rule → `CurriculumValidatorTest` / `CurriculumContentTest`.
- Frontend behavior → a `*.test.tsx` next to the feature in `frontend/src/features/<area>/`.

Show the test failing before the implementation. Don't write production code without a test asking for it.

## Commands

The Java toolchain is pinned in `mise.toml` (temurin-25). mise may not be activated in the shell, so prefix Java/Maven with `mise exec --` (mise is at `/usr/bin/mise`). Run Maven from `backend/`.

```fish
docker compose up -d db                                   # Postgres 17 on 127.0.0.1:5433 (dev DB)
cd backend
mise exec -- ./mvnw spring-boot:run -Dspring-boot.run.profiles=demo   # API on :8080; demo profile seeds mentora@demo.local / aprendiz@demo.local, pw demo-senha-123
mise exec -- ./mvnw test                                  # full suite; needs Docker (Testcontainers starts its own postgres:17)
mise exec -- ./mvnw test -Dtest='Curriculum*'             # content validation only, no DB/Docker needed
mise exec -- ./mvnw test -Dtest=AuthorizationIntegrationTest#otherGroupsAreInvisible   # single test
mise exec -- ./mvnw -DskipTests package                   # jar in target/
echo tools/examples/check.sh | newgrp docker             # (from repo root) run every content/languages example in an isolated container; selftest.sh tests the gate itself
```

Frontend (Node pinned in `mise.toml`), run from `frontend/`:

```fish
mise exec -- npm run dev                      # :5173, proxies /api and /actuator to :8080 (backend must be running)
mise exec -- npm test                         # Vitest (jsdom + MSW), no backend needed
mise exec -- npm run dev:mock                 # UI without backend: MSW in the browser, ?cenario=vazio|meio|avancado
mise exec -- npm run mock:curriculum          # regenerate src/mocks/curriculum.json from content/ (after content changes)
mise exec -- npx vitest run src/features/topic        # one feature
mise exec -- npx vitest run -t 'pede revisão'         # tests matching a name
mise exec -- npm run typecheck && mise exec -- npm run lint && mise exec -- npm run build
```

Config comes from env vars and the root `.env`, which is imported via `spring.config.import: optional:file:../.env[.properties]`. Both `.env` and `studysite.content-dir` (default `../content`) are relative paths, so the app must run with `backend/` as its working directory.

Gotcha: `pkill -f <jar name>` kills the tool's own shell, because the pattern is also in that shell's command line. Stop the server by PID or by the process listening on port 8080.

## Architecture

**Curriculum is content, not data.** `content/*.yaml` (stages, topics/*.yaml, resources, projects, policies) is loaded at startup by `curriculum/CurriculumLoader` into an immutable in-memory `Curriculum`. The app refuses to start if `CurriculumValidator` finds errors, such as:
- broken references
- prerequisite or stage cycles
- incomplete `authored` topics or projects
- a `pending` resource that has a `checkedOn` date

**Areas and branches:** `content/areas.yaml` defines `cs`, `se` and `cyber`; every stage has an `area`, and cyber branches may carry `team: red | blue`. The validator rejects any `dependsOn` or topic prerequisite (even transitive) between red and blue: they are independent tracks, never a mandatory Red → Blue path.

**English content is an overlay:** `content/i18n/en/` mirrors the content files with only translatable fields plus `review: {status: draft | reviewed, reviewedBy, reviewedOn}`. Facts (`url`, `author`, `section`, `verification`, example paths) can't be overlaid. The loader builds a pt-BR and an en `Curriculum`, merging field by field with pt-BR fallback. `/api/curriculum/*?lang=pt-BR|en` returns a `translation: {lang, status: source|reviewed|draft|missing, fallback?}` on each entity. Agent-written English is always `draft`; only a human review makes it `reviewed`. The user's UI language is `app_user.locale` (V4), read from the DB on `/api/auth/me` (not stored in `AppUser`). `/api/me/continue` and `/api/me/topics/{id}` localize content text by `?lang` or, without it, the saved locale. Problem Details use `security/UserLocaleResolver` (the saved locale when logged in, otherwise `Accept-Language`, falling back to pt-BR); the frontend sends `Accept-Language` with the UI language. Stages may declare named `sections: [{id, title, summary}]` (today only `b-red-team` and `b-blue-team`); then every topic of that stage needs `section:`, topics of a section are contiguous and sections appear in declared order (validator), and the Trail groups branch cards by section. Red Team labs run only on localhost/the learner's own machine with synthetic data, and state the scope and authorization rules.

**Language tracks:** `content/languages/` (spec in its `FORMAT.md`) holds concepts compared across C, Java, JavaScript, TypeScript and Python, with runnable examples and their exact `expectedOutput`, served by `/api/curriculum/languages[/{id}]`. The server only serves example files and never runs them. `tools/examples/check.sh` is the gate that runs them (offline, read-only container), and it stays outside Maven. Progress stays per topic: a concept links to topics.

Full courses live in `content/courses.yaml` (record `Course`, served by `GET /api/curriculum/courses?stage=&topic=`). Only freely followable ones enter (`access: open | free-enrollment | audit`, and `audit` needs a `caveat`); the validator rejects `paid`/`restricted`, so exclusions are recorded outside the YAML. YAML maps onto records in `curriculum/Model.java` with `FAIL_ON_UNKNOWN_PROPERTIES`, so a new YAML field needs a record change too. Compact constructors turn missing lists into empty lists. The DB stores **only learner activity** and points to content through stable kebab-case text IDs (`topic_id`, `resource_id`, `project_id`, `milestone_id`). Renaming an ID needs a data migration. Controllers validate incoming IDs with `curriculum.checkTopic/checkResource/checkMilestone`.

**Content rules (from the project brief):** never invent links, chapters, authors or verification dates. `verification.status: verified` requires the date the link was actually opened. Anything unconfirmed is `pending` with no date. Fill `section` only with chapters actually seen in the source's table of contents. All 16 stages and 6 branches (frontend, backend-java, interpreters, systems, blue-team, red-team) are `authored`; every authored topic has a `kit` (3–7 items: the 80/20 starter set) and a `deepDive` (≥2 points for later), and every authored project starts with an `m0-redigitar` milestone plus `practice` references (Akita's "sentar e copiar código"). Projects have `track: lab` (default, tied to a stage) or `track: build` ("construa o seu": compiler, database, Git, malloc, emulator, Raft); the projects page groups by it.

**Persistence:** plain SQL through Spring `JdbcClient` (deliberately no ORM; the user chose this). Schema changes go in new Flyway migrations under `src/main/resources/db/migration/`. V1 also creates the Spring Session tables, because `spring.session.jdbc.initialize-schema=never`. Repositories map rows onto nested records via `.query(Record.class)` (snake_case → camelCase), with timestamps as `OffsetDateTime`. Each package follows the same pattern: a `*Repository` (SQL) plus a `*Controller` holding request records with Bean Validation. There is no separate service layer, except `progress/ProgressService`.

**Auth:**
- Spring Security with JSON login in `auth/AuthController` (not formLogin).
- The `SecurityContext` is saved into an HTTP session persisted by Spring Session JDBC: cookie `STUDYSITE_SESSION`, HttpOnly, SameSite=Lax.
- CSRF uses `csrf.spa()`. Clients GET `/api/auth/csrf`, then send the `XSRF-TOKEN` cookie value back in the `X-XSRF-TOKEN` header.
- The principal `security/AppUser` is serialized into the session, so keep it `Serializable`. Get it in controllers with `@AuthenticationPrincipal AppUser`.

**Authorization lives in code, per request.** There are no global roles: mentor/learner is per group, in `group_member`.
- `group/Access` provides `requireMember` (returns the role) and `requireMentor`. A non-member gets **404, not 403**, so existence isn't revealed.
- `evidence/EvidenceAccess` handles evidence: the owner always reads it; group members read it only when `visibility='group'`. A member who isn't the owner gets 403 on write.
- Owner-only records (`/api/me/*`) filter by `user_id` in SQL, using `WHERE id = ? AND user_id = ?`.
- New endpoints must follow these patterns, and `AuthorizationIntegrationTest` is where boundary tests go.

**Learning-model invariants enforced in code** (these are product requirements, so don't "simplify" them away):
- Resource consumption, exercise attempts, evidence, self-assessment and review are separate tables.
- `ProgressService` derives status in this order: `not_started → exploring → practicing → evidence → demonstrated`. Opening a resource only ever reaches `exploring`. `demonstrated` requires the learner's **own** evidence to be accepted in a review.
- Group project milestones never grant individual proficiency.
- A requester can only `comment` on their own review request, never accept it. A requester comment on `changes_requested` reopens the request.
- Requesting a review shares that evidence with the group.
- Group progress (`ProgressRepository.sharedTopicCounts`) exposes only shared evidence, accepted reviews and the latest self-assessment level, never private resource events or attempts.
- Prerequisites guide (`missingPrerequisites`) but never block access.
- Focus blocks (`focus/`, pomodoro): one open block per user (partial unique index). Counted minutes are the real time **capped at the planned minutes**, so a forgotten timer never inflates metrics; stale open blocks are closed at their planned end on read. Breaks never count, and blocks under 1 minute don't count as blocks. `/api/me/metrics?tz=` takes an IANA zone name only (offsets like `+03:00` have the inverted sign in PostgreSQL). Metrics show totals, weeks, hour/weekday pattern, per-topic time and a GitHub-style calendar (`/api/me/focus-calendar?tz=&year=`, minutes per local day; no year = last 53 weeks), never streaks or consecutive days.
- Personal dashboard (`dashboard/`): `/api/me/activity?days=&tz=` (default 7, max 90; IANA zone via `common/TimeZones.requireIana`) lists only the user's own dated events, plus others' feedback on their own review requests. Its per-topic `statusAtStart` is recomputed by the same `ProgressService` rule over earlier records (`forUserBefore`), never a separate formula. `exercise_attempt.submitted_at` is stamped only on the transition to `submitted`; older attempts keep NULL (no invented timestamp). `/api/me/study-gaps` derives `attempt_without_evidence`, `evidence_without_review` (only when the user has a group) and `no_self_assessment` from the user's own records.
- `/api/me/continue` picks one `nextAction`, in priority order: the user's own restart note, then feedback awaiting a reply, then the in-progress attempt, then the next suggested topic.

**Stack specifics:** Spring Boot 4.1 uses **Jackson 3** (`tools.jackson.*` packages; `JsonNode.asString()`, not `asText()`), and Spring Security 7. MockMvc test autoconfig lives in `org.springframework.boot.webmvc.test.autoconfigure`.

**Tests:** integration tests extend `IntegrationTest`, which runs the full app with security filters and Spring Session against a Testcontainers Postgres. `ApiClient` acts as a cookie-carrying browser: `register("Name")` returns a logged-in client with a unique email, `freshBrowser()` simulates resuming from a new browser, and `withoutCsrf()` tests CSRF. The Spring context and DB are shared across tests, so every test creates its own users and groups instead of cleaning up.

## Frontend architecture

- `frontend/src/api/client.ts` handles every HTTP call. It builds URLs against `window.location.origin` (needed by Node's fetch under jsdom), sends `X-XSRF-TOKEN` from the `XSRF-TOKEN` cookie on non-GET requests (fetching `/api/auth/csrf` first if the cookie is missing), and turns Problem Details into `ApiError(status, detail)`.
- `api/types.ts` mirrors the backend records by hand. When a backend response changes, update it there.
- `api/queries.ts` holds all TanStack Query hooks and the cache `keys`. Any personal mutation invalidates the `['mine']` prefix, so dashboard, progress and the topic workspace refresh together. Group mutations invalidate `['group']`. Curriculum queries use `staleTime: Infinity`.
- Routes live in `app/routes.tsx` and are exported as `routes`, so tests can mount them in a memory router. `RequireAuth` redirects to `/entrar` on 401. URLs are Portuguese (`/topicos/:id`, `/revisoes/:id`, `/time`, `/registro`, ...). Pages other than login and home load through the router's `lazy`, so a navigation in tests is async (`await waitFor(...)` on `router.state.location`). Vendor code is split into `react`/`query`/`markdown` chunks in `vite.config.ts`.
- Styles: `styles/index.css` imports `tokens.css` (both themes; light is default and follows `prefers-color-scheme`), `base.css`, `components.css`, then one sheet per area. Visual direction is "Bancada" (replaced "Caderno de estudo" on 2026-12-13 at the user's request): cool graphite surfaces with indigo for action, depth by shadow rather than rules, dark theme with elevated lighter surfaces (no pure black). One font, Plus Jakarta Sans (`@fontsource-variable/plus-jakarta-sans`; `--font-display` is an alias of `--font`), weights 400–800 only, tabular numbers; `--mono` (JetBrains Mono) only for code. Area/team colors (`--area-*`, `--team-*`) always sit beside the area name. One strong element per screen (the primary `.button`). Tests in `styles/` enforce WCAG contrast of the tokens, font-size ≥ 0.8rem, no infinite animations outside loaders, and zero inline `style={{` in `.tsx`.
- `src/mocks/` holds the dev:mock fixtures. They mirror backend rules (progress derivation, `nextAction`, activity/study-gaps, topic page assembly in `mocks/curriculum.ts`), so a backend rule change needs the mock updated too. The mock worker is stripped from production builds (`dropMockWorker` in `vite.config.ts`).
- i18n: `src/i18n/` (no library) gives `useT()` (`t('ns.key', {vars})`, `_one`/`_other` plurals, `t.rich`), `useFormat()`, `useLocale()`. Messages are JSON per namespace in `src/i18n/messages/{pt-BR,en}/`, and `catalog.test.ts` enforces key and placeholder parity. Labels come from `useLabels()` (`lib/labels.ts`) and dates from `useDates()` (`lib/format.ts`). Curriculum queries send `?lang` and include it in the query key. Content that fell back to pt-BR is wrapped with `lang="pt-BR"` (`lib/translation.ts`), and `TranslationBadge` marks `draft`/`missing`. Test English UI with `signedIn({ locale: 'en' })` or `renderIn('en', ui)`. Route URLs stay Portuguese.
- Content text with light markdown (`code`, **bold**, `-`/`1.` lists) must go through `components/Markdown.tsx` (`Markdown` or `InlineMarkdown`). It builds React elements and never uses `innerHTML`. Code blocks are highlighted by `rehype-highlight` with only the languages registered in `Markdown.tsx` (no auto-detection), so add a language there when content needs it.
- `app/CommandPalette.tsx` is the Ctrl+K search (combobox + listbox with `aria-activedescendant`): topics and projects are filtered locally, resources come from `useResourceSearch` (2+ characters). Loading uses skeletons (`Loading variant="lines"|"cards"`) and empty lists use `EmptyState` with a next action, both in `components/Status.tsx`.
- Accessibility is tested behavior, not decoration:
  - Tests query by role and accessible name, and sections are `aria-labelledby` regions.
  - The roadmap has two views: the Trail (default, `RoadmapTrail`: "Tronco comum" region with one list per stage, optional branches as separate cards outside the spine, Red and Blue as sibling cards with no link between them) and Dependências (`?visao=grafo`, SVG graph with focusable `role="button"` nodes; Enter/Space selects). The list view was removed at the user's request. Below 56rem only the current stage starts expanded.
  - Status tags always carry text; color only reinforces it.
- Tests:
  - `renderApp(path)` from `test/render.tsx` mounts the whole app.
  - `signedIn()`/`signedOut()` from `test/handlers.ts` provide default MSW handlers. Register test-specific handlers in a **second** `server.use(...)` call so they take precedence.
  - MSW 3 uses `onUnhandledFrame: 'error'`, so every request a page makes needs a handler.
  - When data loads after a region renders, use `findBy` inside it.

**Out of MVP scope:** executing submitted learner code on the server (evidence is text and links only), and any paid AI API dependency.
