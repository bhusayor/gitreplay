# Data Dictionary

## Provenance vocabulary

Every metric in the normalized model carries one of these states:

| Provenance | Meaning | Display rule |
| --- | --- | --- |
| `measured` | Returned directly by a suitable GitHub API field for the defined scope | May be presented as a total only when the API semantics support it |
| `derived` | Deterministically calculated from complete measured inputs | State the calculation in help text when it is not obvious |
| `estimated` | Calculated from incomplete, sampled, or proxy inputs | Label “estimated” adjacent to the value |
| `unavailable` | Cannot be obtained reliably for this account, period, or visibility | Show an honest unavailable/insufficient-data state; never substitute zero |

`partial` is a completeness flag, not a provenance type. A measured field can still be partial if GitHub identifies excluded activity or retrieval ended early.

## Shared dimensions

| Field | Definition |
| --- | --- |
| `accountId` | Stable GitHub node/database identifier used internally and for safe cache identity |
| `login` | Current public GitHub login, normalized only according to documented GitHub behavior |
| `year` | User-selected Gregorian calendar year |
| `from` | Inclusive start timestamp, normally `YYYY-01-01T00:00:00Z` |
| `through` | Inclusive UTC end timestamp used by GitHub. It is the earlier of request time or December 31 at `23:59:59.999Z`. |
| `dataCutoffDate` | UTC calendar date of `through`. The current day can be in progress. |
| `visibility` | `public` uses the server’s scope-free token. `personal` uses an owner-bound OAuth session and may include private or internal activity. |
| `schemaVersion` | Version of the normalized Wrapped transport contract |
| Algorithm version | Phase 1 metric semantics are versioned with the Wrapped contract. Personality uses v1 of the rules below. |

Calendar-day streaks are based on the contribution calendar's date semantics returned by GitHub, not inferred local working hours. The UI must not describe them as consecutive 24-hour periods.

## Account lookup

| Metric/field | Intended source | Provenance | Definition and caveat |
| --- | --- | --- | --- |
| Public profile | REST user endpoint | Measured | ID, username, display name, avatar URL, profile URL, and account creation date |
| Email candidate | REST user search and exact public profile email check | Measured | A candidate association based on publicly searchable data. If several accounts match, the visitor selects one inline. |
| Account selection | Unambiguous match or inline user choice | Derived | Selects a public profile for display. It provides no proof of account ownership. |

## Annual activity metrics

Phase 1 uses the following public GitHub sources. The exact GraphQL operations were validated against GitHub’s published schema.

| Metric | Intended source | Provenance | Definition and limitations |
| --- | --- | --- | --- |
| Contribution calendar | GraphQL `contributionsCollection.contributionCalendar` | Measured | Date/count cells within the requested contribution window and permitted visibility |
| Total visible contributions | Contribution calendar total | Measured | GitHub-defined profile contribution total, verified against the selected daily cells. The calendar may include anonymized activity if the profile owner opted to display it. |
| Commit contributions | GraphQL commit contribution totals/groups | Measured | GitHub-attributed commit contributions in the window; describe scope exactly and do not call it every commit authored |
| Pull requests opened | GraphQL pull-request contributions | Measured | PRs attributed as contributions during the window, subject to GitHub visibility/counting rules |
| Issues opened | GraphQL issue contributions | Measured | Issues attributed as contributions during the window |
| Code reviews | GraphQL pull-request review contributions, if exposed for the subject | Measured | Qualifying review contributions in the window; unavailable if the API cannot expose a reliable subject total |
| Repository contributions | GraphQL `totalRepositoryContributions` | Measured | Count of repository creations attributed in the selected window. |
| Repositories created | GraphQL `repositoryContributions` | Measured | Available repository identities within the authorized visibility. Pagination and visibility can limit coverage. |
| Most contributed-to repositories | Commit contribution groups by repository | Derived | Rank up to 25 returned groups by GitHub’s commit count. Compare group and commit coverage against collection totals. Break ties by repository name. |
| Repository concentration | Leading available commit group and annual commit total | Derived | Leading returned repository’s commits divided by verified attributed commits across the selected scope. The ranking caveat still applies if some groups are missing. |
| Project replay | GitHub’s commit, pull request, issue, and review contribution groups, plus returned repository creations | Measured and derived | Shows the selected account’s activity in that repository for the replay year. A missing group implies zero only if group count and grouped contribution total reconcile with GitHub’s annual figures. Each group is capped at 25 repositories. Category shares use the account’s same-year total for the same activity type and visibility. |
| Estimated top languages | REST repository language bytes combined with contribution weighting | Estimated | Proxy for languages of contributed-to repositories, not code personally written; exclude inaccessible language data and publish coverage |
| Latest recorded streak | Complete annual calendar | Derived | Most recent sequence of consecutive positive-count dates in the selected period. It can end before the cutoff. |
| Longest contribution streak | Calendar cells | Derived | Maximum consecutive calendar dates with count greater than zero inside the window; ties do not change length |
| Most active month | Calendar cells grouped by UTC-labelled calendar month | Derived | Month with highest summed contribution count; stable tie-break is earliest month unless product copy presents a tie |
| Most active day | Calendar cells | Derived | Date with highest contribution count. Ties select the earliest date. |
| Active coding days | Calendar cells | Derived | Days with at least one visible GitHub contribution of any type. |
| Weekend contribution percentage | Calendar cells | Derived | Contributions on Saturday and Sunday divided by all visible calendar contributions, multiplied by 100. A zero total gives a null percentage. |
| Restricted contribution count | GraphQL `restrictedContributionsCount` | Measured | GitHub’s opt-in anonymized count. A returned zero indicates zero disclosed restricted contributions. Keep it separate from the calendar total. |
| Year-over-year change | Complete daily calendars for the selected and prior years | Derived | `(current - prior) / prior` through equivalent calendar cutoff dates. Exclude the current partial UTC day and clamp February 29 to February 28 if the prior year is not a leap year. A zero prior count has no percentage baseline. |
| Pace and bursts | Complete daily calendar | Derived | Median active-day count, busiest tenth of active days rounded up, strongest rolling seven-day window, and longest run with no recorded contributions. Uses completed UTC days in the selected window and excludes pre-account days when creation date is known. |
| Activity vs. frequency | Matched prior-year daily calendars | Derived | Shows active day counts and mean contributions per active day alongside total change. Ratios are unavailable for windows with no active days. |

Dates before verified account creation can be filled with known zeros. Daily series with these fills use derived provenance. Missing days after account creation remain missing. Derived calendar aggregates require all expected days and a sum consistent with GitHub’s calendar total. When the calendar confirms zero activity, the peak day and month are null and the streak and active-day count are zero.

## Repository language estimate

Phase 1 language estimates use these rules:

1. Select up to eight repositories from the visibility-appropriate commit ranking.
2. Retrieve language byte distributions from GitHub for those repositories.
3. Normalize languages within each repository.
4. Weight each repository distribution by the user's supported contribution count to that repository.
5. Sum and normalize across repositories.
6. Return the estimate with repository and contribution coverage.

This estimate must never be labelled “lines written,” “code written,” or an exact personal language breakdown. Generated/vendor classification follows GitHub Linguist through the API and inherits its limitations.

## Code changes and features

The account report discovers up to 100 visible repositories with commit contributions for the selected period. The project report reads the selected repository directly. Both use the annual wrap’s UTC cutoff and authenticated visibility.

| Field | Definition |
| --- | --- |
| Lines added and removed | Sums of GitHub’s commit diff additions and deletions for author-filtered, non-merge commits in the default branch’s history, by commit date. Each commit SHA is counted once across pages and repositories. GitHub includes tracked text such as documentation, dependencies and generated files. |
| PRs opened | Count of visible PRs authored by the user and created during the window, in any current state. Repository reports add a repository filter. |
| PRs merged | Count of the user’s authored PRs merged during the window, regardless of who merged them or when they opened. A PR may contribute to both counts. |
| Feature highlights | Up to 12 feature titles with the full matching PR or commit description, when provided. The project inspects the user’s non-merge commits and up to 50 most recently updated authored PRs merged during the window. Conventional `feat:` or `feature:` titles qualify, including scopes and breaking-change markers. Merged PRs can also qualify via a `feature` or `enhancement` label. Matching titles appear once, preferring a PR description when available. Feature cards display plain text and preserve line breaks. Hidden HTML comments are removed. An empty list means no matching evidence was found. |

History scans resume against the same revision and cursor. Incomplete repository discovery or unreadable pages yield a lower bound when some history was verified. An entirely unreadable history yields unavailable. A successfully inspected empty history yields zero.

## Developer personality v1

The strongest qualifying ratio wins. Ties follow table order. A missing or partial metric cannot qualify. Each result shows the measurement that selected it.

| Personality | Threshold for a score of one |
| --- | --- |
| Marathoner | 14 consecutive active days |
| Reviewer | 12 review contributions |
| Problem Solver | 12 opened issue contributions |
| Architect | 6 repositories created |
| Explorer | Commit contributions in 10 repositories |
| Collaborator | 20 opened PR contributions |
| Regular | 80 active days |
| Weekend Warrior | 65% weekend contributions and at least 10 active days |

Below all thresholds, a profile created in the selected year gets Rookie. A verified empty calendar gets Observer, another verified calendar gets Tinkerer, and insufficient calendar data gets Wildcard. The story, public share card and PNG use the same rule on their respective visibility’s data.

## Completeness metadata

A `WrappedData` result should be able to express:

| Field | Purpose |
| --- | --- |
| `status` | `complete`, `partial`, or `unavailable` for a metric/result |
| `provenance` | One of the four provenance values above |
| `coverage` | Optional numerator/denominator or percentage for an estimate |
| `caveatCode` | Stable code used to render concise qualification text |
| `observedAt` | Server timestamp for the normalized retrieval |
| `sourceWindow` | Exact timestamps used for the source query |

Zero is a valid value only when retrieval succeeded and the source explicitly supports zero. Network failure, access restrictions, missing fields, truncated pagination, and invalid payloads are not zero.

## Excluded claims

GitReplay must not calculate or imply these from public GitHub data:

- Hours worked or days worked
- Productivity, impact, code quality, or developer rank
- Exact lines of code personally authored
- Complete private activity in the unauthenticated experience
- Exact annual totals derived from the limited Events API
- Employment status, location history, demographic traits, or intent
