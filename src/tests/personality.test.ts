import { describe, expect, it } from "vitest";
import { metric, unavailable } from "@/lib/analytics/annual";
import { developerPersonality } from "@/lib/analytics/personality";
import { replayFixture } from "./fixtures/replay";

describe("annual personality", () => {
  it.each([
    ["longestStreak", 14, "The Marathoner"], ["pullRequestReviewContributions", 12, "The Reviewer"],
    ["issueContributions", 12, "The Problem Solver"], ["repositoryContributions", 6, "The Architect"],
    ["commitRepositoryCount", 10, "The Explorer"], ["pullRequestContributions", 20, "The Collaborator"],
    ["activeCodingDays", 80, "The Regular"],
  ])("uses verified %s as evidence", (field, value, name) => {
    const data = { ...replayFixture(), [field]: metric(value, "derived") };
    expect(developerPersonality(data).name).toBe(name);
  });
  it("uses a minimum sample and stable tie order", () => {
    const data = { ...replayFixture(), weekendContributionPercentage: metric(80, "derived"), activeCodingDays: metric(10,"derived") };
    expect(developerPersonality(data).name).toBe("The Weekend Warrior");
    expect(developerPersonality({...data,activeCodingDays:metric(9,"derived")}).name).toBe("The Tinkerer");
    expect(developerPersonality({...replayFixture(),longestStreak:metric(14,"derived"),issueContributions:metric(12,"measured")}).name).toBe("The Marathoner");
  });
  it("distinguishes a new profile, empty year, and insufficient evidence", () => {
    expect(developerPersonality(replayFixture(2022, true)).name).toBe("The Rookie");
    expect(developerPersonality(replayFixture(2024, true)).name).toBe("The Observer");
    expect(developerPersonality({...replayFixture(),totalVisibleContributions:unavailable(),longestStreak:metric(200,"derived",true)}).name).toBe("The Wildcard");
  });
});
