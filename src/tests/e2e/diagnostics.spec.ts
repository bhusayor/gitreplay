import { expect, test, type Page } from "@playwright/test";
import { fullReplayFixture, replayFixture, replayProfile } from "../fixtures/replay";

const featureDescription = [
  "Move through the editor with the arrow keys.",
  "Use the arrow keys to move between changes. ".repeat(7).trim(),
  "Press Enter to open the selected change.",
].join("\n\n");

async function openChapter(page: Page, label: string) {
  const scene = page.locator("[data-chapter]").filter({ has: page.locator(".chapter-kicker", { hasText: label }) });
  await scene.locator(".chapter-kicker").scrollIntoViewIfNeeded();
}

test.beforeEach(async ({ page }) => {
  await page.route("**/api/github/changes", route => {
    const project = route.request().postDataJSON().project;
    const count = (value: number) => ({ value, status: "complete", provenance: "derived" });
    return route.fulfill({ json: {
      linesAdded: count(project ? 31 : 131), linesRemoved: count(8), opened: count(2), merged: count(1),
      pending: [], incomplete: false, repositories: [project ?? "fixture-dev/git-lab"], diffs: [["fixture-oid",project ? 31 : 131,8]],
      repositoriesRead: 1, commitsRead: 1, features: project ? [
        { title: "Keyboard navigation", description: featureDescription },
        { title: "Side-by-side diffs", description: "Compare two revisions in a split editor and jump straight to changed lines." },
        { title: "Saved editor layout", description: "Return to the same pane sizes when you reopen a workspace." },
      ] : [],
    } });
  });
  await page.route("https://avatars.githubusercontent.com/**", (route) => route.fulfill({
    contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="green"/></svg>',
  }));
});

test("the production server reports application health", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

test("inline lookup opens a vertical interactive story on mobile", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/github/lookup", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ username: "fixture-dev" });
    await route.fulfill({ json: { partial: false, candidates: [replayProfile] } });
  });
  await page.route("**/api/wrapped/fixture-dev?year=2024", (route) => route.fulfill({ json: fullReplayFixture() }));
  await page.route("**/api/wrapped/fixture-dev?year=2023", (route) => route.fulfill({ json: replayFixture(2023) }));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your GitHub year." })).toBeVisible();
  await expect(page.getByText("Connection setup required")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("mobile-landing.png"), fullPage: true });
  await page.getByLabel("GitHub username or public email").fill("fixture-dev");
  await expect(page.getByRole("status")).toHaveText("Found @fixture-dev");
  await expect(page.locator(".lookup-field img")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Confirm an account" })).toHaveCount(0);
  await page.getByRole("button", { name: /^Year / }).press("ArrowDown");
  await page.getByRole("button", { name: "2024", exact: true }).click();
  let releaseReports: () => void = () => {};
  const reportsReady = new Promise<void>(resolve => { releaseReports = resolve; });
  const requests: (string | undefined)[] = [];
  await page.route("**/api/github/changes", async route => {
    requests.push(route.request().postDataJSON().project);
    await reportsReady;
    await route.fallback();
  });
  await page.getByRole("button", { name: "View wrap" }).click();
  await expect(page.getByRole("heading", { name: "Wrapping 2024" })).toBeVisible();
  const loading = page.getByRole("list", { name: "Wrap progress" });
  await expect(loading.getByText("Contribution calendar")).toBeVisible();
  await expect(loading.getByText("Ready", { exact: true }).first()).toBeVisible();
  await expect(loading.getByText("Code changes")).toBeVisible();
  await expect(page.getByText("Calendar ready. Putting the rest together.")).toBeVisible();
  await page.getByRole("button", { name: "Remix pixels" }).click();
  await expect(page.getByText("Lightning bolt", { exact: true })).toBeVisible();
  await expect.poll(() => requests.includes("fixture-dev/git-lab")).toBe(true);
  await expect(page.getByRole("heading", { name: "3 active days." })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("mobile-loading.png") });
  await page.getByRole("button", { name: "Open wrap now" }).click();
  await expect(page.getByRole("heading", { name: "3 active days." })).toBeVisible();
  releaseReports();
  const sound = page.getByRole("button", { name: "Sound off" });
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await sound.click();
  const playing = page.getByRole("button", { name: "Sound on" });
  await expect(playing).toHaveAttribute("aria-pressed", "true");
  await playing.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  expect(await page.evaluate(() => {
    const logo = document.querySelector(".replay-top .wordmark");
    const sound = document.querySelector(".replay-tools .sound-button");
    return Boolean(logo && sound && logo.getBoundingClientRect().right <= sound.getBoundingClientRect().left);
  })).toBe(true);
  await expect(page.getByRole("button", { name: /^(Previous|Next)$/ })).toHaveCount(0);
  await page.keyboard.press("PageDown");
  await expect.poll(() => page.locator(".replay-deck").evaluate((deck) => deck.scrollTop)).toBeGreaterThan(0);
  await expect(page.locator(".replay-deck")).toHaveCSS("scroll-snap-type", "y mandatory");
  await expect(page.locator("#chapter-calendar")).toHaveCSS("scroll-snap-stop", "always");
  await page.keyboard.press("PageUp");
  await expect.poll(() => page.locator(".replay-deck").evaluate((deck) => deck.scrollTop)).toBe(0);
  await expect(page.locator("#chapter-opening")).toContainText("6 contributions in 2024");
  await openChapter(page, "Monthly activity");
  await page.getByRole("button", { name: "February, 2 contributions" }).click();
  await expect(page.locator(".monthly-panel .panel-result")).toContainText("2 contributions");
  await page.getByRole("button", { name: "March, 4 contributions" }).click();
  await expect(page.locator(".monthly-panel .panel-result")).toContainText("67%");
  await page.screenshot({ path: testInfo.outputPath("mobile-total.png") });
  await openChapter(page, "Longest streak");
  await expect(page.locator("#chapter-streak h2")).toHaveText("3 days");
  await page.getByRole("slider", { name: "Explore days in streak" }).fill("2");
  await expect(page.locator(".run-readout")).toHaveText("Mar 22 contributions");
  await page.screenshot({ path: testInfo.outputPath("mobile-streak.png") });
  await openChapter(page, "Daily calendar");
  await page.getByRole("button", { name: "Change month" }).click();
  await page.getByRole("button", { name: "February", exact: true }).click();
  await page.getByRole("button", { name: "Feb 29, 2 contributions" }).click();
  await expect(page.locator("#chapter-calendar .panel-result")).toHaveText("Feb 292 contributions");
  await page.screenshot({ path: testInfo.outputPath("mobile-calendar.png") });
  await expect(page.getByRole("button", { name: "Chapters" })).toHaveCount(0);
  await expect(page.locator("[data-chapter]")).toHaveCount(14);
  await openChapter(page, "Code changes");
  await expect(page.locator("#chapter-changes .diff-figures")).toContainText("+131");
  await openChapter(page, "Developer personality");
  await expect(page.locator("#chapter-personality h2")).toHaveText("The Tinkerer");
  await openChapter(page, "Repositories");
  const projectRow = page.getByRole("button", { name: /fixture-dev\/git-lab/ });
  await projectRow.click();
  const projectHeading = page.getByRole("heading", { name: "git-lab", level: 1 });
  await expect(projectHeading).toBeFocused();
  await expect(page.locator(".project-page .diff-figures")).toContainText("+31");
  const features = page.locator(".feature-log");
  await expect(features.getByRole("heading", { name: "What you shipped" })).toBeVisible();
  const featureHeading = features.getByRole("heading", { name: "Keyboard navigation" });
  await featureHeading.scrollIntoViewIfNeeded();
  await expect(featureHeading).toBeInViewport();
  const cards = features.locator("li");
  expect((await cards.nth(0).boundingBox())?.y).toBeLessThan((await cards.nth(1).boundingBox())?.y ?? 0);
  const description = cards.first().locator(".feature-description");
  expect(await description.textContent()).toBe(featureDescription);
  await expect(description).toHaveCSS("white-space", "pre-wrap");
  await expect(description).toHaveCSS("overflow", "visible");
  await expect(features.getByRole("link")).toHaveCount(0);
  expect(requests.filter(project => project === "fixture-dev/git-lab")).toHaveLength(1);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("mobile-project.png") });
  await page.getByRole("button", { name: /Back to replay/ }).click();
  await expect(projectHeading).not.toBeVisible();
  await expect(projectRow).toBeFocused();
  await openChapter(page, "Recap");
  await expect(page.getByRole("heading", { name: "Your GitReplay." })).toBeInViewport();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  expect((await download).suggestedFilename()).toBe("gitreplay-fixture-dev-2024.png");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("desktop replay supports scroll motion, year comparisons and a public friend matchup", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your GitHub year." })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1440);
  const form = await page.locator(".replay-form").boundingBox();
  const cover = await page.locator(".cover-calendar").boundingBox();
  expect(form && cover && form.x + form.width <= cover.x).toBe(true);
  await expect(page.locator(".cover-days button").last()).toHaveCSS("opacity", "1");
  await page.screenshot({ path: testInfo.outputPath("desktop-landing.png"), fullPage: true, animations: "disabled" });
  await page.route("**/api/wrapped/fixture-dev?year=2024", (route) => route.fulfill({ json: fullReplayFixture() }));
  await page.route("**/api/wrapped/fixture-dev?year=2023", (route) => route.fulfill({ json: replayFixture(2023) }));
  await page.goto("/?user=fixture-dev&year=2024");
  await expect(page.getByRole("heading", { name: "3 active days." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sound off" })).toBeVisible();
  await page.getByRole("button", { name: "Peak day" }).click();
  await expect(page.locator(".pass-date")).toContainText("Feb 29");
  await expect(page.getByRole("heading", { name: "3 active days." })).toHaveCSS("opacity", "1");
  await page.screenshot({ path: testInfo.outputPath("desktop-story.png") });
  await page.locator("#chapter-work").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Reviews 1" }).click();
  await expect(page.locator(".work-result")).toContainText("reviews submitted");
  await openChapter(page, "Pace & peaks");
  await page.getByRole("button", { name: "Busiest periods" }).click();
  await page.getByRole("slider", { name: "Explore seven-day contribution totals" }).fill("0");
  await expect(page.locator(".week-history figcaption")).toContainText("Jan 7");
  await expect(page.getByText(/Busiest seven days/)).toBeVisible();
  await openChapter(page, "Repositories");
  const project = page.getByRole("button", { name: /example-org\/issue-desk/ });
  await project.click();
  const report = page.getByRole("region", { name: "issue-desk" });
  await expect(report).toBeVisible();
  await expect(report.getByText("100% of your annual count")).toHaveCount(2);
  const cards = report.locator(".project-feature-grid li");
  await expect(cards).toHaveCount(3);
  const title = await report.getByRole("heading", { name: "issue-desk" }).boundingBox();
  const firstCard = await cards.nth(0).boundingBox();
  const secondCard = await cards.nth(1).boundingBox();
  const stats = await report.getByRole("heading", { name: "Code changes" }).boundingBox();
  const contributionStats = await report.getByRole("heading", { name: "Contributions by type" }).boundingBox();
  expect(title && firstCard && secondCard && stats && contributionStats && title.y < stats.y
    && firstCard.x < secondCard.x && Math.abs(firstCard.y - secondCard.y) < 12
    && stats.y < firstCard.y && contributionStats.y < firstCard.y).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("desktop-project.png"), animations: "disabled" });
  await report.getByRole("heading", { name: "What you shipped" }).evaluate(heading => heading.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: testInfo.outputPath("desktop-features.png"), animations: "disabled" });
  await page.keyboard.press("Escape");
  await expect(report).not.toBeVisible();
  await expect(project).toBeFocused();
  await page.goForward();
  await expect(report).toBeVisible();
  await page.goBack();
  await expect(project).toBeFocused();
  await page.getByRole("button", { name: "Created", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Created this year" })).toBeVisible();
  await page.locator("#chapter-languages").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "CSS 30%" }).click();
  await expect(page.getByRole("heading", { name: "CSS · 30%" })).toBeVisible();
  await page.locator("#chapter-change").scrollIntoViewIfNeeded();
  await expect(page.locator("#chapter-change h2")).toHaveText("2 more.");
  await page.getByRole("button", { name: "Active days", exact: true }).click();
  await expect(page.locator(".comparison-panel .score-pair")).toContainText("20243");
  await page.getByRole("button", { name: "February, 2023: 0, 2024: 2" }).click();
  await expect(page.locator(".yoy-note")).toContainText("2 in 2024");
  await openChapter(page, "Friend vs friend");
  const rival = replayFixture(2024, true);
  rival.profile = { ...rival.profile, accountId: 999, username: "fixture-friend" };
  await page.route("**/api/wrapped/fixture-friend?year=2024", route => route.fulfill({json: rival}));
  await page.getByLabel("Friend’s GitHub username").fill("fixture-friend");
  await page.getByRole("button", {name:"Compare", exact:true}).click();
  await expect(page.locator(".match-board")).toContainText("@fixture-dev leads by 6");
  await page.getByRole("button", {name:"Longest streak", exact:true}).click();
  await expect(page.locator(".match-board")).toContainText("@fixture-dev leads by 3");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1440);
});

test("shared links lead with public stats and invite visitors to create a replay", async ({ page }) => {
  let personalRequests = 0;
  await page.route("**/api/github/personal**", (route) => {
    personalRequests++;
    return route.abort();
  });
  await page.route("**/api/wrapped/fixture-dev?year=2024", (route) => route.fulfill({ json: fullReplayFixture() }));
  await page.goto("/share/fixture-dev?year=2024");
  await expect(page.getByRole("heading", { name: "@fixture-dev’s year in code." })).toBeVisible();
  await expect(page.locator(".summary-card")).toContainText("Visible contributions");
  await expect(page.getByRole("link", { name: "Create my GitReplay" })).toHaveAttribute("href", "/");
  expect(personalRequests).toBe(0);
});

test("a connected replay publishes only a public share URL", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "share", {
    value: async ({ url }: ShareData) => { document.documentElement.dataset.shareUrl = url; },
  }));
  await page.route("**/api/github/personal?year=2024", (route) => route.fulfill({ json: { ...fullReplayFixture(), visibility: "personal" } }));
  await page.route("**/api/github/personal?year=2023", (route) => route.fulfill({ json: { ...replayFixture(2023), visibility: "personal" } }));
  await page.goto("/?personal=1&year=2024");
  await expect(page.getByText("Private session", { exact: true })).toBeVisible();
  await openChapter(page, "Recap");
  await expect(page.getByRole("button", { name: "Download PNG" })).toHaveCount(0);
  await page.getByRole("button", { name: "Share public recap" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-share-url", /\/share\/fixture-dev\?year=2024$/);
});

test("an empty account shows a truthful opening and recap", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/wrapped/fixture-dev?year=2024", (route) => route.fulfill({ json: replayFixture(2024, true) }));
  await page.route("**/api/wrapped/fixture-dev?year=2023", (route) => route.fulfill({ json: replayFixture(2023, true) }));
  await page.goto("/?user=fixture-dev&year=2024");
  await expect(page.locator("#chapter-opening h1")).toHaveText("0 active days.");
  await expect(page.locator(".pass-date")).toContainText("No recorded activity");
  await expect(page.locator("[data-chapter]")).toHaveCount(14);
  await expect(page.getByText("Pace needs at least one active day.")).toBeVisible();
});

test("invalid input is announced inline without sending a lookup", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("GitHub username or public email").fill("invalid/login");
  await expect(page.getByRole("status")).toContainText("Enter a GitHub username or a public email address.");
  await expect(page.getByRole("button", { name: "View wrap" })).toBeDisabled();
});

test("only ambiguous public emails show account choices", async ({ page }) => {
  await page.route("**/api/github/lookup", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ email: "owner@example.test" });
    await route.fulfill({ json: { partial: false, candidates: [
      { ...replayProfile, avatarUrl: null },
      { ...replayProfile, accountId: 124, username: "fixture-second", displayName: null, avatarUrl: null },
    ] } });
  });
  await page.goto("/");
  await page.getByLabel("GitHub username or public email").fill("owner@example.test");
  await expect(page.getByRole("status")).toHaveText("Choose an account below.");
  await expect(page.getByRole("button", { name: "View wrap" })).toBeDisabled();
  await page.getByRole("button", { name: /fixture-second/ }).click();
  await expect(page.getByRole("status")).toHaveText("Found @fixture-second");
  await expect(page.getByRole("button", { name: "View wrap" })).toBeEnabled();
});


test("early submit opens the resolved account and the cover supports keyboard exploration", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/github/lookup", route => route.fulfill({ json: { partial: false, candidates: [replayProfile] } }));
  await page.route("**/api/wrapped/fixture-dev?year=*", route => route.fulfill({ json: fullReplayFixture() }));
  await page.goto("/");
  const cover = page.locator(".cover-calendar");
  await expect(cover.locator("figcaption")).toHaveText("2026");
  await expect(cover.getByRole("link")).toHaveCount(0);
  await expect(cover.getByRole("button")).toHaveCount(365);
  await expect(cover.getByRole("button").last()).toHaveAccessibleName("Dec 31, 2026");
  const firstDay = cover.getByRole("button", { name: "Jan 1, 2026", exact: true });
  await firstDay.focus();
  await firstDay.press("ArrowRight");
  await expect(page.locator(".cover-readout")).toContainText("Jan 8");
  const account = page.getByLabel("GitHub username or public email");
  await account.fill("fixture-dev");
  await account.press("Enter");
  await expect(page.getByRole("heading", { name: "3 active days." })).toBeVisible();
});


test("a personal replay compares only public calendars and supports ties", async ({ page }) => {
  const personal = fullReplayFixture();
  const empty = replayFixture(2024, true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/github/personal?year=*", route => route.fulfill({json: {...personal, visibility:"personal"}}));
  await page.route("**/api/wrapped/fixture-dev?year=2024", route => route.fulfill({json:empty}));
  await page.route("**/api/wrapped/fixture-friend?year=2024", route => route.fulfill({json: {
    ...empty, profile: {...empty.profile, username:"fixture-friend", accountId:888},
  }}));
  await page.goto("/?personal=1&year=2024");
  await page.getByRole("link", {name:"Compare with a friend"}).click();
  await expect(page.locator("#chapter-friends h2")).toBeInViewport();
  await page.getByLabel("Friend’s GitHub username").fill("@fixture-friend");
  await page.getByRole("button", {name:"Compare", exact:true}).click();
  await expect(page.locator(".match-board")).toContainText("A tie");
  await expect(page.locator(".match-board .score-pair strong")).toHaveText(["0","0"]);
});
