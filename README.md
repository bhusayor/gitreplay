# GitReplay

GitReplay is a public GitHub year-in-review experience that turns annual developer activity into a personalised, cinematic, and shareable story. It takes inspiration from the pacing of music “wrapped” experiences while using an original editorial and generative visual identity.

GitReplay turns GitHub activity into an immersive, chapter-by-chapter story. Connect your own account for a personal report that includes private and internal contributions GitHub authorizes, or look up a public profile. A single public match shows the avatar in the input.

The replay snaps between fourteen full-height screens. Scroll, swipe, or use Page Up and Page Down to move between sections. The opener shows active days and first and peak dates. Each month has a labeled contribution count. The streak report shows consecutive dates and daily counts for the longest and most recent runs, and the pace chapter compares a typical active day with the busiest periods. In **Repositories**, open a project’s full-screen report for attributed commits, opened pull requests and issues, reviewed pull requests, and each project count’s share of the account’s annual count when both figures are available. Back returns to the same repository list. Year over year compares matched periods. Code changes shows the lines added and removed in authored, non-merge default-branch commits and the counts of PRs opened and merged. Project reports open with the repository title, code changes, and contribution totals. The feature grid follows with complete descriptions from GitHub. The loader starts account totals and two project reports before opening the wrap. Sound starts off and can be enabled in the wrap header. Every wrap includes a developer personality with its supporting evidence. The opener also links to a public friend matchup for contributions, active days, and longest streak. GSAP animates each screen in both scroll directions.

## Documentation

- [Product definition](docs/PRODUCT.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)
- [Data dictionary](docs/DATA-DICTIONARY.md)
- [Design system](docs/DESIGN-SYSTEM.md)
- [Progress log](docs/PROGRESS.md)
- [Contributor and agent rules](AGENTS.md)

## Local development

Use Node.js 22.12+ in the 22.x line or Node.js 24.x. The npm lockfile pins Next.js, React, Tailwind CSS, Zod, Vitest, and Playwright.

```sh
npm ci
test -f .env.local || cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Public username lookup and application health work without credentials. For email candidate verification and annual stats, set `GITHUB_TOKEN` in `.env.local` to a **personal access token (classic) with no scopes selected**. GitReplay checks the token's scopes before authenticated requests. Keep the token in `.env.local`. [GitHub token setup](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)

### Enable personal replays

1. Register a GitHub OAuth App using `http://localhost:3000` for the homepage and `http://localhost:3000/api/github/callback` for the authorization callback. Use your HTTPS origin for a hosted environment.
2. Set `GITHUB_OAUTH_CLIENT_ID` and `GITHUB_OAUTH_CLIENT_SECRET` in `.env.local`, confirm `NEXT_PUBLIC_APP_URL` matches the registered origin, and restart Next.js.
3. Select the year and **Connect GitHub**. After GitHub authorization, the app opens the signed-in account’s report. To revoke the app’s authorization completely, use [GitHub’s application settings](https://github.com/settings/applications).

GitReplay requests the read-only `read:user` scope for contribution data and `offline_access` to receive an expiring token. The app discards refresh tokens, refuses broader scopes, and keeps access tokens in a one-hour server-side session. Private GitHub activity depends on GitHub’s contribution rules, organization policies, and the detail the API returns. GitReplay does not request broad repository write access. [GitHub OAuth web flow](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps) · [ContributionsCollection scope](https://docs.github.com/en/graphql/reference/users#contributionscollection)

| Endpoint | Input and output |
| --- | --- |
| `POST /api/github/lookup` | JSON with exactly one of `username` or `email`. Returns `candidates` and `partial`. |
| `GET /api/wrapped/[username]?year=2026` | Returns versioned Wrapped statistics. Omitting `year` uses the current UTC year. |
| `GET /api/github/personal?year=2026` | Returns stats for the verified OAuth session owner. Requires a session cookie and bypasses public caching. |
| `GET /share/[username]?year=2026` | Shows a public stats card and invites the viewer to create a replay. |
| `POST /api/github/changes` | Reads account or project code changes through the wrap cutoff. Larger histories return a continuation for the next request. Personal reports require the owner’s session. |
| `GET /api/health` | Returns `{"status":"ok"}` for application liveness. |

API errors contain a stable code, a public message, and a request ID. A rate-limit response also provides `Retry-After`.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium --only-shell
npm run test:e2e
```

Vitest uses synthetic fixtures and a mocked GitHub transport. Playwright starts the production build on loopback port 3100 and checks responsive layout, inline lookup, snap scrolling, public friend comparisons, data controls, sound, and PNG export using intercepted GitHub responses.

### Live GitHub smoke test

Start the app with a scope-free token, then enter a public profile and reveal a completed year. Try a known public profile email and check that one candidate appears directly in the input. Try an unknown username or email to exercise the fallback states. Avoid asserting exact counts because GitHub activity changes.

```sh
curl --json '{"username":"octocat"}' http://localhost:3000/api/github/lookup
curl 'http://localhost:3000/api/wrapped/octocat?year=2024'
curl http://localhost:3000/api/health
```

Check that an annual result includes the requested dates, per-metric statuses, and estimated-language coverage when available. Automated tests use fixtures independently of the live token.

Revalidate the exact GraphQL operations using [GitHub’s published schema](https://docs.github.com/en/graphql/overview/public-schema) and `node scripts/check-github-schema.mjs /path/to/schema.docs.graphql`.

## Deployment

The in-process development cache holds up to 64 complete public annual results. Set its lifetime using `GITREPLAY_CACHE_TTL_SECONDS` (default 300). OAuth flows and sessions also live in bounded process-local memory. Deploy with a shared server-side session store across instances and add distributed rate limiting before unrestricted launch.

Public recaps provide a PNG and a share link built from the current origin, username, and year. Personal replays can share the same public recap without transmitting private metrics. Links created on localhost work on the machine running GitReplay. A hosted instance supplies publicly reachable links.

## Data promise

GitReplay qualifies statistics as measured, derived, estimated, or unavailable. Submitted email addresses are used in memory for public GitHub lookup and discarded. Repository languages estimate the makeup of sampled repositories weighted by commit contributions.
