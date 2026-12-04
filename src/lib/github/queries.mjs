const repositoryFields = "repository { nameWithOwner url visibility }";
const repositoryGroups = [
  "commitContributionsByRepository",
  "pullRequestContributionsByRepository",
  "issueContributionsByRepository",
  "pullRequestReviewContributionsByRepository",
].map((field) => `${field}(maxRepositories: 25) {
        ${repositoryFields}
        contributions(first: 1) { totalCount }
      }`).join("\n      ");
const createdFields = `repositoryContributions(first: 50, after: $cursor) {
  nodes { isRestricted ${repositoryFields} }
  pageInfo { hasNextPage endCursor }
}`;

export const annualQuery = `query AnnualContributions(
  $login: String!, $from: DateTime!, $through: DateTime!, $cursor: String
) {
  rateLimit { cost remaining resetAt }
  user(login: $login) {
    databaseId
    contributionsCollection(from: $from, to: $through) {
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      totalRepositoryContributions
      restrictedContributionsCount
      totalRepositoriesWithContributedCommits
      totalRepositoriesWithContributedPullRequests
      totalRepositoriesWithContributedIssues
      totalRepositoriesWithContributedPullRequestReviews
      ${repositoryGroups}
      ${createdFields}
    }
  }
}`;

export const createdRepositoriesQuery = `query CreatedRepositories(
  $login: String!, $from: DateTime!, $through: DateTime!, $cursor: String
) {
  rateLimit { cost remaining resetAt }
  user(login: $login) {
    databaseId
    contributionsCollection(from: $from, to: $through) { ${createdFields} }
  }
}`;
