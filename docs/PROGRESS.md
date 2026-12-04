# Progress

This log records completed work and verified checks. Planned work belongs in `ROADMAP.md`; this file must not describe planned features as implemented.

## Current state

- **Current milestone** — The redesign includes ten named chapters and full-screen repository reports.
- **Application status** — The responsive website and three API routes run locally.
- **Live verification** — Public annual retrieval, public-email lookup, and the public share page passed. Private OAuth still needs app credentials for a live authorization test.
- **Repository status at inspection:** Workspace was empty and was not initialized as a Git repository

## 2026-12-04 — Wrap opener and comparisons

- Added the View wrap button and a date card for first and peak activity. The monthly view prints counts by month and the selected month’s share of the total.
- Rebuilt year-over-year comparisons around absolute change, active days, contributions per active day, and paired monthly values through matched cutoffs.
- Added friend matchups using complete public calendars through the same completed UTC day, including for visitors in a personal session.
- Added bidirectional scroll transitions and checked the mobile opener and year comparison using the public account from the design feedback. Lint, type checking, the production build, 66 unit tests and ten browser tests passed.

## 2026-12-04 — Annual totals and streaks

- Moved the lookup beside the calendar and split the year into two bands. Narrow screens show the form first.
- Redesigned the eleven-screen report. The annual total includes monthly and cumulative chart modes. Streaks have their own daily inspector for the longest and latest recorded runs. Weekday distribution has a separate screen.
- Updated the contribution-type chart, daily calendar, language and comparison views, repository index, and on-screen and downloadable recap.
- Verified the production build, lint, TypeScript, 66 unit tests, and nine browser tests. Reviewed the desktop layout and phone screenshots of the total and streak screens.

## 2026-12-04 — Calendar homepage and replay lookup

- The green homepage calendar is a bundled snapshot of a verified public GitHub year. It supports pointer, keyboard, and touch selection, with a GSAP entrance and reduced-motion support.
- Removed the chapter picker and landing-page filler. The replay includes a scrubber for seven-day totals and selectable language bands.
- Reproduced HTTP 429 during anonymous username lookup. Configured lookup now uses the scope-checked server token. Confirmed the live button flow opened @octocat’s replay. Submitting during inline lookup also opens the resolved profile.
- Checked the production build, lint, TypeScript, 66 unit tests and nine browser tests, including the 320 px mobile layout.

## 2026-12-04 — Editorial redesign

- Redesigned the landing page, replay, project report, and share card with Instrument Serif, a paper-and-cobalt palette, and an original geometric cover. Removed the connection setup panel. The header offers GitHub connection when OAuth is configured.
- Added keyboard-accessible year, month, and chapter pickers. The story has ten named scroll-snap chapters with separate monthly, daily, and pace views. Empty and incomplete data have explicit states.
- Replaced the repository dialog with a full-screen report. The browser Back action restores the repository list and focus. The report displays annual shares when the project and annual counts support the comparison.
- ESLint, strict TypeScript, the production build, 66 Vitest tests, and eight Chromium tests passed. Reviewed screenshots at 320 px and 1440 px. The live public smoke check returned a rate-limit response. Browser tests use verified fixture counts, and live OAuth still requires app credentials.

## 2026-12-04 — Project replays

- Added a repository picker and project dialog inside the annual replay. The account’s commits, opened pull requests and issues, reviewed pull requests, and shares of annual activity appear where GitHub can verify them.
- Normalized GitHub’s repository contribution groups in the existing annual request. Collaboration-only projects appear alongside commit and creation activity. Unreconciled groups leave unknown counts unavailable.
- Public and personal results retain their existing data boundaries. A live public request returned three projects with complete coverage and verified project commits. Personal repository visibility was checked with mocked OAuth.
- Lint, strict TypeScript, production build, official GraphQL schema validation, 66 Vitest tests, and eight Chromium checks passed. The project dialog was exercised on desktop and at 320 px, including keyboard close and focus restoration.

## 2026-12-04 — Personal replays, deeper insights, and sharing

- Made the story snap to viewport-height chapters with native scroll, keyboard paging, and a chapter index. Expanded content remains reachable on small screens, and GSAP and WebGL retain their reduced-motion and graphics fallbacks.
- Added median active-day pace, busiest rolling week, activity concentration, quiet periods, review share, repository focus, and an aligned comparison of active days and contributions per active day.
- Added a read-only GitHub OAuth flow with PKCE, bounded server-side sessions, and an owner-bound personal API. The integration uses authorized private and internal contribution data when GitHub provides it. It excludes personal results from the public cache and share routes.
- Added a dedicated public recap that leads with the selected account’s stats and invites visitors to create their own.
- Lint, strict type checking, the production build, 64 Vitest tests, and eight Chromium checks passed. Verified the live public recap and public stats routes, and confirmed that an anonymous request for personal stats returns 401. OAuth was tested with mocked credentials, scope verification, and session isolation.
- Register and configure a GitHub OAuth app using the README to test live private access. Multi-instance hosting still requires shared server-side session storage.

## 2026-12-04 — Scroll-driven replay

- Replaced the slide player with native vertical scrolling, a synchronized progress rail, and direct chapter links. Up to eight chapters appear according to available data.
- Added distinct GSAP timelines and interactive views for activity dates, streaks, weekday rhythm, contribution types, repositories, languages, and year-over-year comparison. Removed repeated standalone metrics and the personality label from the story and recap.
- Added a rotatable WebGL terrain based on actual observed calendar days. Missing days are omitted from the mesh, the static calendar covers WebGL failure, and reduced motion disables automatic movement.
- Created the Replay icon and wordmark, added locally hosted display, body, and data fonts, and carried the logo into PNG exports.
- Updated `src/components`, `src/app`, `src/lib`, npm dependencies, and the unit and browser tests. Lint, strict type checking, the production build, 60 Vitest cases, and six Chromium checks passed. Tested 320 px layouts, both scroll directions, progress tracking, charts, audio controls, PNG export, WebGL, and its fallback.
- The live 2025 public calendar for the smoke-test account reconciled with its complete annual total. Both official GitHub GraphQL schema checks still passed.

## 2026-12-04 — Website and Wrapped

- Replaced the diagnostic console with a responsive landing page and inline username or public-email lookup. Resolved accounts show an avatar in the input. Ambiguous results offer an inline choice.
- Added 14 animated chapters with keyboard, swipe, and progress navigation, plus original Web Audio music and a mute control.
- Added aligned prior-year analysis, deterministic developer personalities, a recap preview, PNG export, and share links.
- Updated the application in `src/app`, `src/components`, and `src/lib`. Added story fixtures and mobile/desktop checks under `src/tests`.
- Lint, strict type checking, production build, 59 Vitest tests, and five Chromium tests passed. Reviewed desktop and 320 px mobile screenshots.
- Live smoke checks returned a complete public annual result and matched a publicly listed email to its expected profile. The token and email were omitted from smoke-test output.
- The site is available locally. Public sharing requires hosting, and unrestricted launch requires distributed rate limiting and shared caching.

## 2026-12-04 — Phase 1

### Delivered

- Next.js App Router, strict TypeScript, Tailwind CSS, ESLint, npm lockfile, Vitest, Playwright, and validated server environment configuration.
- Server-only GitHub REST and GraphQL clients. The lookup route resolves personal usernames and verifies public email candidates for confirmation.
- The Wrapped route returns UTC annual calendar metrics, visible contribution aggregates, paginated repository creation details, commit rankings, language estimates, and metric provenance.
- The health route reports liveness. The development console exercises profile confirmation and statistics retrieval.
- Request limits, deadline and retry handling, rate-limit backoff, scope verification, and a bounded development cache.

### Files

- Project configuration and tooling in `package.json`, `package-lock.json`, `.env.example`, `.gitignore`, the TypeScript, ESLint, PostCSS, Vitest, and Playwright configs, and `scripts/check-github-schema.mjs`.
- Application in `src/app`, `src/components`, `src/config`, `src/lib`, and `src/types`.
- Synthetic fixtures and checks in `src/tests`.
- Setup, source definitions, implementation boundaries, and phase status in `README.md` and `docs/`.

### Verification

- `npm run lint` passed.
- `npm run typecheck` passed.
- `npm test` passed all 56 unit and mocked integration tests.
- `npm run build` passed using the default Turbopack build with loopback access.
- `npm run test:e2e` passed all three Chromium tests against the production build.
- Both GraphQL operations passed validation against the official GitHub schema. The build's browser assets contained no GitHub API origin, token environment name, or synthetic token.

### Outstanding

- The workspace had no GitHub credentials. Live GraphQL retrieval, public-email search behavior, and real query cost remain unverified. The README includes a smoke test.
- Shared caching and distributed rate limiting are required before unrestricted public launch.

## 2026-12-04 — Project foundation

### Completed

- Inspected the workspace and confirmed there was no existing code, configuration, documentation, or Git metadata to reconcile.
- Added permanent engineering, design, privacy, data-integrity, accessibility, and workflow rules.
- Defined the product vision, audiences, journey, non-goals, experience requirements, and voice.
- Planned application boundaries, GitHub integration, validation, caching, security, testing, rendering, and deployment concerns.
- Established the ten-phase delivery roadmap and detailed Phase 1 scope and acceptance criteria.
- Defined metric provenance and initial public GitHub data semantics, including explicit estimate limitations.
- Established a provisional design system direction and reduced-motion requirements.

### Files created

- `AGENTS.md`
- `README.md`
- `docs/PRODUCT.md`
- `docs/ARCHITECTURE.md`
- `docs/ROADMAP.md`
- `docs/DATA-DICTIONARY.md`
- `docs/PROGRESS.md`
- `docs/DESIGN-SYSTEM.md`

### Verification

- Documentation file presence: passed; all eight requested files are present.
- Internal Markdown references: passed; referenced local documents and the Phase 1 roadmap heading are present.
- Trailing-whitespace scan: passed.
- Lint: not run; no linter or application exists yet.
- TypeScript check: not run; no TypeScript project exists yet.
- Tests: not run; no test runner or application exists yet.
- Production build: not run; no application or package manifest exists yet.

### Outstanding decisions for Phase 1

- Select compatible stable package versions and supported Node.js runtime.
- Verify current GitHub public-email search behavior using official documentation and integration tests.
- Verify GraphQL contribution fields, public visibility semantics, query cost, and pagination strategy.
- Decide the minimal initial cache adapter and route-handler boundary.

## 2026-12-04 — Code changes, repository features and developer personalities

- Added on-demand account and project reports for authored default-branch diff additions and deletions, plus separately dated opened and merged PRs. History resumes across requests and deduplicates shared commits.
- Project reports link feature-marked commits and merged PRs. Developer personality v1 uses verified annual activity in the story, recap, shared card, and PNG, including outcomes for empty or incomplete years.
- Live public checks completed the current-year account scan across 18 repositories and exercised a historical project with different opened and merged PR counts. Validated the operations against GitHub’s published schema.
- Verification passed lint, strict TypeScript, 81 unit and integration tests, 10 Playwright tests, and the production build.

## Homepage calendar for 2026

Replaced the example profile’s saved contribution counts with a January–December 2026 calendar. The green date cells spell the year. A caption below the chart shows 2026 and the date selected by touch, pointer, or keyboard.

## 2026-12-05 — Wrap preparation, feature descriptions and soundtrack

- Added a pixel-heart loader that prepares account code changes, the first two project reports and the prior-year comparison. Larger scans continue after the wrap opens. Each report reuses its results while the wrap stays open.
- Project feature highlights now show titles and short descriptions from GitHub. The header sound control starts off and can enable an original 114 BPM loop with drums, bass and keys.
- Verified the GitHub GraphQL schema, lint, strict TypeScript, production build, 81 unit and integration tests, and 10 browser tests. The mobile test holds report requests open to verify the loading screen, checks that project data is reused, and exercises the sound toggle.

## 2026-12-05 — Interactive wrap loader

The loading screen shows actual request status for the contribution calendar, code changes, project highlights and year-over-year comparison. Visitors can remix the pixel board or open the wrap as soon as the calendar is ready. The mobile browser test verifies the artwork changes, opening early, and reuse of reports that finish in the background.

Lint, strict TypeScript, the production build, 81 unit and integration tests, and 10 browser tests passed.

## 2026-12-05 — Project highlights layout

Project reports now lead with the repository title and place “What you shipped” immediately below it. Each highlight has a title and a GitHub-sourced description in a color-block card. Desktop shows two columns, mobile shows one, and code changes and contributions follow the cards. The report uses one reader for both features and stats.

Verified the project layout at 320 px and 1440 px. Lint, strict TypeScript, the production build, 81 unit and integration tests, and 10 browser tests passed.

## 2026-12-05 — Project report order and full descriptions

Code changes and contributions now appear before “What you shipped.” The feature cards use the report’s Instrument Serif headings and green panels. Descriptions retain their full text and line breaks, with hidden HTML comments removed.

Verified the production build, lint, strict TypeScript, 81 unit and integration tests, and 10 browser tests. Coverage includes a description longer than the previous 280-character limit.

## 2026-12-05 — Pastel feature cards

The feature grid cycles through mint, apricot, lavender, and blush. Verified the palette in desktop and mobile browser runs. The production build, lint, strict TypeScript, 81 unit and integration tests, and 10 browser tests passed.

## 2026-12-05 — Feature card styling

Feature cards now alternate yellow, deep green, and red with dark outlines and offset shadows. On desktop, cards tilt slightly in alternating directions. Verified the production build, lint, strict TypeScript, 81 unit and integration tests, and 10 browser tests.
