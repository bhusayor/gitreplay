# Product Definition

## Vision

GitReplay transforms a developer’s annual GitHub activity into an interactive story. It shows where the work accumulated, how activity changed, and which signals can be verified. A personal report can include activity that GitHub authorizes the signed-in owner to see.

## Product principles

1. **Story before dashboard.** Data is paced into a narrative with deliberate reveals and distinct poster-like scenes.
2. **Truth before spectacle.** Missing or approximate data is disclosed; visual drama never implies false precision.
3. **Private by consent, public when shared.** The owner can connect GitHub for a personal report. Shared recaps use the public integration.
4. **No registration required.** A visitor can look up a public profile, view a Wrapped, and create their own.
5. **Identity without judgement.** Personality labels are playful, deterministic, explainable, and avoid ranking one working style above another.
6. **Designed for sharing.** Generated artifacts remain legible, attributable, and useful outside the interactive experience.

## Primary audience

- Developers who want a memorable reflection on their year
- Open-source maintainers and contributors
- Developer communities celebrating collective work
- Visitors arriving through someone else's shared result

## Core journey

1. Arrive on the landing page and understand the promise.
2. Connect your GitHub account for a personal report, or enter a GitHub username or publicly searchable email address for a public report.
3. See the matching avatar in the input. Choose a profile inline if several accounts match.
4. Wait through an honest, useful processing state.
5. Scroll one chapter at a time and use the interactive charts to explore pace, focus, collaboration, and change.
6. Review the summary and its data scope.
7. Share a public recap. Visitors see the selected profile’s stats and can create their own replay.

## Functional scope

The complete product vision includes account lookup, annual contribution analysis, contribution heatmaps, activity totals, repository and language insights, streaks, temporal patterns, year-over-year comparison, personality, Code DNA, animated stories, share cards, developer comparison, GitHub Roast, historical experiences, optional authentication, and personalised videos.

These capabilities are delivered only in the phase order defined in `ROADMAP.md`.

## Non-goals

- A replacement for GitHub Insights or an engineering productivity platform
- An employee-performance, hiring, or developer-quality score
- Inferring private work from public activity
- Reconstructing exact code volume, effort, hours worked, or productivity
- Scraping GitHub pages or bypassing API access controls
- Persisting a searchable database of submitted people or email addresses
- Using paid generative AI to assign personalities or produce roasts

## Experience requirements

- The primary story works at 320 px wide and scales to large displays.
- All essential actions work by keyboard and with assistive technology.
- A reduced-motion version preserves hierarchy and narrative clarity.
- Empty, partial, suspended, renamed, rate-limited, and unavailable profiles have designed states.
- Users can skip, move backward, pause auto-advance where present, and exit the story.
- Statistics that are estimated or incomplete are labelled near the value, with a concise explanation available.
- Share output is previewed before download or publication.

## Success signals

Initial qualitative and product signals:

- Visitors see the intended public account in the input and can reveal its Wrapped in one step.
- A high proportion of completed lookups reach the final story.
- Users understand which values are estimates in usability review.
- Shared artifacts lead new visitors into their own lookup.
- The experience remains usable under reduced motion and on mobile.
- GitHub API errors and limits degrade honestly rather than producing false results.

Analytics event names, retention rules, and consent behavior will be specified before analytics is introduced. Submitted usernames may appear in operational requests; submitted email addresses must never appear in product analytics.

## Voice

Copy is concise, warm, specific, and developer-aware. It celebrates patterns found in the data without pretending to know motivation. Avoid productivity moralising, empty superlatives, corporate jargon, and jokes that become insults.
