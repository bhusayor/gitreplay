# Roadmap

## Delivery rules

Phases are sequential. A phase starts only after explicit instruction and finishes only when its acceptance criteria, quality checks, and documentation updates pass. Discovery may refine a later phase, but implementation may not leak forward.

Every phase closes with lint, strict typecheck, relevant tests, a production build, documentation updates, and an entry in `PROGRESS.md`.

## Foundation: documentation and architecture planning

**Status:** Complete

**Deliverables:** permanent contributor rules, product definition, architecture plan, roadmap, data dictionary, progress log, and design-system direction.

This foundation deliberately contains no app scaffold or production implementation.

## Phase 1: Architecture and API integration

**Status:** Implemented. A credentialed public annual retrieval passed.

### Objective

Create a production-quality application foundation and prove reliable, typed, server-only access to the GitHub APIs without building the product UI.

### Planned work

- Scaffold Next.js App Router with strict TypeScript and Tailwind CSS.
- Select compatible stable dependency versions and document runtime requirements.
- Add lint, typecheck, unit-test, end-to-end-test, and production-build scripts.
- Establish the source boundaries described in `ARCHITECTURE.md`.
- Add validated environment configuration and a secret-free `.env.example`.
- Implement a server-only GitHub client with GraphQL and REST adapters.
- Implement typed public username lookup.
- Implement public email candidate lookup using GitHub user search and an exact public profile email check.
- Define bounded request timeouts, pagination, rate-limit metadata, safe retries, and stable error mapping.
- Define versioned domain contracts and a bounded development cache.
- Calculate UTC calendar metrics, repository rankings, repository creation lists, and language estimates for the development console.
- Add synthetic fixtures, unit tests, contract tests, and route-level integration tests.
- Add a minimal diagnostic surface only as needed to verify integration; do not build the Phase 2 landing page.

### Acceptance criteria

- No GitHub token or upstream sensitive detail can reach the client bundle or logs.
- Valid username, missing user, invalid input, rate limit, forbidden response, malformed upstream data, and transient upstream failure are covered by tests.
- GitHub responses are validated before entering the domain layer.
- Annual query boundaries are explicit UTC timestamps and covered by boundary/leap-year tests.
- Public email lookup uses documented GitHub behavior and supports multiple verified candidates and a username fallback.
- GraphQL query cost/rate-limit information is captured and pagination is bounded.
- Routine tests make no live GitHub calls.
- Lint, strict typecheck, tests, and production build pass.
- README setup instructions and `PROGRESS.md` reflect what was actually implemented.

### Out of scope

Landing-page art direction, year-over-year comparisons, Wrapped stories, personalities, share cards, developer comparison, roast, video, authentication, Redis provisioning, and deployment automation.

## Phase 2: Visual identity and landing page

**Status:** Implemented in the local website.

Define production tokens, typography, generative motifs, responsive layout, landing experience, lookup form states, accessibility behavior, and the first motion grammar. Use mocked/adapter-backed lookup data without implementing later story scenes.

**Exit signal:** a distinctive, responsive landing and inline lookup experience with reduced-motion behavior and browser checks at mobile and desktop widths.

## Phase 3: Profile lookup and data processing

**Status:** Inline profile resolution and aligned year-over-year totals implemented. A live public-email lookup returned the expected account.

Extend the Phase 1 normalization for the product experience, validate definitions and caveats with live public API samples, and add year-over-year inputs where supported.

**Exit signal:** a tested, versioned `WrappedData` model can be produced from synthetic fixtures and real public API smoke tests without fabricating missing values.

## Phase 4: Animated Wrapped experience

**Status:** Adaptive vertical experience implemented with GSAP chapter timelines, a WebGL opener, an original soundtrack, and reduced-motion support.

Build the full-screen story player, navigation, progress, loading/recovery states, individually art-directed metric scenes, data-driven graphics, animation orchestration, responsive compositions, and intentional reduced-motion variants.

**Exit signal:** the complete public-data story is navigable by touch, pointer, and keyboard, remains legible at target viewports, and meets performance budgets established in the phase.

## Phase 5: Developer personality and Code DNA

**Status:** Developer personality v1 is implemented in the story, recap and PNG. Code DNA remains open.

Define versioned deterministic scoring, minimum-data thresholds, ties, explanations, and visual compositions for developer personality and Code DNA. Add fixture-based regression tests to make every outcome explainable.

**Exit signal:** identical normalized input and algorithm version always produce the same explainable output, with low-data states that do not overclaim.

## Phase 6: Shareable cards

**Status:** Browser PNG export and share links implemented. Social preview metadata and hosted links remain open.

Design downloadable summary formats and social metadata; implement server-rendered images using `next/og` or Satori after a compatibility spike. Preview exactly what will be shared, label estimated metrics, and validate safe rendering of user-controlled text.

**Exit signal:** accessible download/share flows produce deterministic, legible assets in required aspect ratios without exposing private or unconfirmed data.

## Phase 7: Developer comparison and GitHub Roast

**Status:** Not started

Add consent-aware comparison based on comparable public metrics and a deterministic, playful roast system with safety rules, opt-in language, low-data behavior, and share controls.

**Exit signal:** comparisons communicate incompatible/missing data honestly, and roast output is deterministic, non-abusive, and never based on protected or private traits.

## Phase 8: Wrapped video generation

**Status:** Not started

Introduce Remotion, a job/render architecture, progress and failure recovery, caption-safe compositions, audio licensing rules, and cost/resource limits.

**Exit signal:** a bounded, reproducible render pipeline creates a downloadable accessible video without blocking the core web experience.

## Phase 9: Authentication and authorised private contributions

**Status:** Read-only GitHub OAuth and owner-bound contribution retrieval implemented. Live authorization needs OAuth app credentials. Shared session storage is required for multi-instance hosting.

The authorization flow uses PKCE and a short-lived server-side session. It requests `read:user` and expiring-token support, keeps personal reports out of public cache and sharing, and ends the local session when the visitor leaves a personal replay. GitHub application settings handle provider revocation.

**Exit signal:** authenticated data is consented, scope-minimized, segregated, revocable, and covered by authorization tests.

## Phase 10: Testing, optimisation and deployment

**Status:** Not started

Harden cross-browser behavior, accessibility, performance, security headers, abuse controls, observability, caching, resilience, and Vercel deployment. Add Upstash Redis only if traffic and multi-instance behavior require persistent caching.

**Exit signal:** production readiness checklist passes, operational ownership is documented, and deployment/rollback paths are rehearsed.

## Deferred decision register

| Decision | Decide in | Reason for deferral |
| --- | --- | --- |
| Exact stable package versions | Phase 1, recorded in the npm lockfile | Dependency compatibility and reproducible installs |
| Redis provider/configuration | Phase 10 or earlier evidence | Not necessary before persistent multi-instance cache demand |
| Share-image renderer | Phase 6 | Needs font/layout compatibility spike |
| Video hosting/render topology | Phase 8 | Depends on render time, cost, and product demand |
| OAuth scopes and session storage | Phase 9 | Requires explicit private-data design and threat review |
