# Architecture

## Phase 1 implementation

The Next.js App Router serves the GitReplay site and three Node.js route handlers. GitHub requests go through server-only adapters. The browser receives public profile projections and a versioned Wrapped result. It never receives credentials or raw GitHub responses.

| Location | Responsibility |
| --- | --- |
| `src/app` and `src/components` | Request routing, inline profile lookup, story playback, and share card preview |
| `src/config/server.ts` | Validated environment configuration |
| `src/lib/github` | REST and GraphQL transport, Zod response validation, error mapping, and retrieval orchestration |
| `src/lib/analytics` and `src/types` | Pure UTC calendar calculations, estimates, ranking, and normalized contracts |
| `src/lib/validation` and `src/lib/cache` | Request inputs and a bounded process-local cache |
| `src/tests` | Synthetic fixtures and unit, route, and Chromium tests |

Add UI primitives, Wrapped components, motion, hooks, personality, and static assets when a feature needs them.

## REST lookup

Username lookup uses the public user endpoint and accepts personal accounts. Email lookup uses GitHub user search with `in:email type:user` and an exact, case-insensitive public profile email check. Both lookups use the verified server token when configured. Search reads at most three pages of 10 results. Multiple verified results remain selectable. Missing or undiscoverable matches get the same username fallback. Email input travels in the JSON request body and is used as a search parameter only on GitHub’s API. It is discarded after lookup. GitReplay keeps no email cache or application logs of submitted values. [GitHub user search](https://docs.github.com/en/search-github/searching-on-github/searching-users#search-by-account-name-full-name-or-public-email)

The inline lookup waits 700 ms after a valid input settles and cancels superseded requests. One verified result fills the input avatar. Multiple results require a choice in the same form. Reveal retrieves the selected public profile's annual record and opens the story.

## Story, audio, and sharing

The browser presents twelve screens in a viewport-height snap container. Native vertical scrolling and keyboard paging all navigate the same container. Each chapter has a state for missing data. A separate cancellable request loads the prior year's calendar using the same visibility mode for an aligned comparison.

The annual GraphQL request includes repository groups for commits, issues, opened pull requests, and reviews. The server normalizes them with the returned creation records so the project picker can include collaboration-only repositories. A project opens as a full-screen view backed by the annual result. A generic browser-history entry lets Back restore the repository list, scroll position, and focus. The selected project stays in memory, and the URL contains no repository name. Personal groups follow the same authorization and caching boundary as the rest of the personal replay.

Each section owns a GSAP timeline tied to the replay scroll container. Entrances replay in both directions. Scroll progress drives the outgoing text and incoming color transitions. Reduced motion shows the final static layout. Friend comparisons use complete public calendars through the earlier of the two last complete UTC dates. Starting from a personal replay fetches the owner’s public counterpart for the matchup.

The browser synthesizes the original soundtrack using Web Audio, starts playback after a Reveal gesture, and exposes a sound toggle. Deep-linked replays start muted. The share card is rendered to PNG with Canvas, and share URLs contain only the public username and year.

## Annual retrieval

1. Validate the username and a year from 2008 through the current UTC year. A missing year defaults to the current UTC year.
2. Resolve the public profile and stable numeric ID. In development, check the normalized annual cache.
3. Query GitHub from January 1 at 00:00 UTC through the current request timestamp or December 31 at 23:59:59.999 UTC for a prior year. Both query endpoints are inclusive.
4. Validate the response and account identity. Retain verified fields on partial GraphQL errors and report unavailable metrics explicitly.
5. Retrieve at most 200 creation records through GraphQL cursor pagination. Rank at most 25 public commit groups using each connection’s commit total. Track coverage against GitHub’s reported totals.
6. Estimate languages using the REST language distributions of up to eight ranked public repositories. Report the repositories and commit contributions covered.
7. Return the normalized result with an observation timestamp, cutoff, metric provenance, completeness, and notes.

The GraphQL operations were checked against GitHub’s downloadable public schema. Query responses include cost, remaining points, and reset time for internal handling. A credentialed smoke test returned a complete annual result for a public profile. [GitHub GraphQL schema](https://docs.github.com/en/graphql/overview/public-schema)

## Privacy and failure handling

Authenticated requests require a scope-free classic token. The integration checks the token’s scope header against GitHub’s rate-limit endpoint before first use. It refuses unexpected non-public repository records at the GraphQL boundary. Publicly disclosed restricted contribution counts remain separate from repository data and are excluded from caching when nonzero. [GitHub OAuth scopes](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps)

The app caps lookup bodies at 1 KiB, allows bounded GitHub requests per minute per process, and cancels upstream work after 22 seconds or on client disconnect. Each GitHub request has a four-second timeout. Network failures and retryable server errors get at most one delayed retry with jitter. Rate limits trigger a resource-specific backoff and are propagated with `Retry-After` when they prevent primary retrieval. Optional repository work can return partial results.

### Personal access and sharing

The OAuth flow uses one-time state, PKCE, and an expiring GitHub access token. The callback verifies the granted scope and resolves the account through GitHub’s authenticated user endpoint. It places only an opaque identifier in an HttpOnly session cookie. The personal report is bound to that account and bypasses the public cache. Private repository records may appear inside the authorized replay when GitHub returns them.

The public share route derives its statistics from the public integration every time. Personal sessions supply neither data nor tokens to the share route or export. A public recap leads with the selected account’s metrics and links visitors to create their own.

HTTP failures expose a stable error code, public message, and request ID. Responses use `Cache-Control: no-store`. The health route reports process liveness without contacting GitHub or inspecting credentials.

## Development cache and launch boundary

The in-memory cache holds up to 64 complete public annual results with zero disclosed restricted contributions. Keys use the stable account ID, year, public visibility, schema version, and UTC date for the current year. This keeps yesterday’s cached response from serving as today’s snapshot. Cached values retain their original cutoff timestamp. Expiration is configurable with `GITREPLAY_CACHE_TTL_SECONDS`.

Before unrestricted public launch, add shared caching and distributed rate limiting. In-process limits and backoff apply independently to each instance. Video, authentication, and private-data consent retain their own roadmap phases.

## Tests

Vitest covers validation, UTC calendar calculations, terrain geometry, cache expiration, error mapping, and route behavior through mocked GitHub transport. Playwright checks native scrolling, data controls, public friend comparisons, playback, share links, and PNG export. Its story tests intercept lookup and Wrapped responses. The README describes the separate live smoke test with a scope-free token.

## On-demand change reports

Once the annual result arrives, the loader starts the account history scan, prepares the first two project reports in sequence, and requests the previous year for comparison. It waits up to 15 seconds for those follow-up requests before opening the wrap. Users can open it earlier once the annual result is ready. Longer scans continue using the same in-memory readers. Other projects load on first open. Readers are scoped to one wrap and aborted when it closes. The server verifies account identity and visibility, runs bounded GitHub GraphQL history batches, and returns revision-pinned cursors. The browser deduplicates diff records by commit SHA and resumes a failed continuation from the last successful batch. Public share links only load the public annual report.
