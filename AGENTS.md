# GitReplay Agent Guide

This file defines permanent project rules for every human or automated contributor. Read it before changing the repository. More specific `AGENTS.md` files may add rules for a subdirectory, but may not weaken these rules.

## Product boundary

GitReplay is a public, web-based GitHub year-in-review. It turns a person's public annual GitHub activity into a cinematic, interactive, shareable story. It is an editorial storytelling product, not a general analytics dashboard.

Work only on the phase explicitly requested. Do not pre-build roadmap features, speculative abstractions, authentication, persistence, video generation, comparison, or roast features before their phase.

## Required workflow

Before implementation:

1. Read `README.md` and the relevant files in `docs/`.
2. Inspect the repository for existing components, utilities, tests, and conventions.
3. Check `docs/PROGRESS.md` and the current phase acceptance criteria in `docs/ROADMAP.md`.
4. State any material assumption that changes scope or data semantics.

After each completed phase:

1. Run linting.
2. Run the TypeScript strict-mode check.
3. Run relevant unit, integration, and end-to-end tests.
4. Run a production build.
5. Fix failures caused by the phase.
6. Update affected documentation and `docs/PROGRESS.md`.
7. Report changed files, verified behavior, command results, and outstanding issues. Never claim a check ran when it did not.

## Engineering rules

- Use Next.js App Router, strict TypeScript, Tailwind CSS, Zod, Vitest, and Playwright.
- Prefer Server Components. Add `"use client"` only at the smallest interactive or animation boundary.
- Keep GitHub transport code, validation, domain calculations, caching, and presentation separate.
- Parse all external data at the boundary with Zod. Domain code must not consume unvalidated API payloads.
- Use explicit result and error types for expected failures; do not use exceptions as ordinary control flow.
- Keep calculations deterministic and cover them with fixtures and unit tests.
- Avoid `any`, unsafe casts, non-null assertions, hidden global state, and barrel files that create circular dependencies.
- Avoid unnecessary dependencies. Check platform and existing-project capabilities first.
- Use meaningful names and small modules. Comments should explain decisions or data limitations, not restate code.
- Keep server-only modules marked with `server-only` where appropriate. Never import them into a Client Component.
- Do not hardcode real user statistics. Test fixtures must be clearly synthetic.
- Preserve accessible HTML and keyboard behavior. Meet WCAG 2.2 AA contrast where practical.
- Support narrow mobile screens, large desktop displays, touch, keyboard input, and `prefers-reduced-motion`.
- Animation must never block lookup, navigation, reading, or recovery from an error.

## GitHub data rules

- Never fabricate an unavailable metric. Display unavailable, partial, or estimated states honestly.
- Preserve metric provenance: `measured`, `derived`, `estimated`, or `unavailable` as defined in `docs/DATA-DICTIONARY.md`.
- Do not label estimates as totals. In particular, public event history is not a reliable annual total.
- Use calendar boundaries deliberately. Default annual windows use UTC and record the exact inclusive/exclusive timestamps used for retrieval.
- Do not count the same underlying contribution twice in an aggregate.
- Developer personality and Code DNA must use versioned, deterministic rules—not a paid AI model.
- Changes to metric definitions require updates to `docs/DATA-DICTIONARY.md` and regression fixtures.
- Respect GitHub rate limits and surface rate-limit failures without repeatedly retrying.

## Privacy and security

- GitHub tokens and other secrets stay server-side and out of logs, client bundles, URLs, generated images, fixtures, and error responses.
- Never request or expose private GitHub information without explicit authentication, consent, and phase scope.
- Email lookup is limited to publicly searchable GitHub information. Normalize the input in memory; do not persist, cache, log, or include submitted email addresses in analytics.
- Do not reveal whether a non-public email belongs to an account. A failed email lookup must use a neutral response.
- Minimize stored data. Cache public, normalized GitHub results by stable account ID, year, schema version, and algorithm version—not by submitted email.
- Sanitize user-controlled text before interpolation into HTML, metadata, SVG, image generation, logs, or share copy.
- Apply request limits, timeouts, bounded retries with jitter, and abuse controls at public API boundaries.
- Public share artifacts must be opt-in and contain only the fields previewed to the user.

## Design rules

- Treat each Wrapped story as an individually art-directed digital poster within one coherent visual system.
- Favor expressive editorial type, bold flat color, generative geometry, kinetic type, data-driven composition, and cinematic transitions.
- Do not copy Spotify assets, layouts, typography, color sequences, or motion signatures.
- Avoid generic SaaS dashboards, excessive gradients, glassmorphism, rounded-card grids, decorative icon noise, and filler copy.
- Motion should communicate sequence, emphasis, or data. Provide an intentional reduced-motion composition, not merely zero-duration animation.
- Use design tokens for color, type, spacing, motion, and layering. Do not scatter arbitrary values through components.

## Change discipline

- Preserve unrelated user changes and keep each change scoped to the requested phase.
- Do not commit secrets, generated build output, dependency caches, or local environment files.
- Add environment names and safe examples to `.env.example`; never add live values.
- Document architectural decisions that affect multiple modules in `docs/ARCHITECTURE.md`.
- Update `docs/DESIGN-SYSTEM.md` when introducing a reusable visual token or interaction pattern.
- A phase is complete only when its acceptance criteria pass and its documentation is current.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
