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

export const changeScopeQuery = `query ChangeScope(
  $login: String!, $from: DateTime!, $through: DateTime!, $discover: Boolean!,
  $opened: String!, $merged: String!, $featureSample: Int!, $totals: Boolean!
) {
  user(login: $login) {
    id databaseId
    contributionsCollection(from: $from, to: $through) @include(if: $discover) {
      totalRepositoriesWithContributedCommits
      commitContributionsByRepository(maxRepositories: 100) { repository { nameWithOwner visibility } }
    }
  }
  opened: search(query: $opened, type: ISSUE, first: 1) @include(if: $totals) { issueCount }
  merged: search(query: $merged, type: ISSUE, first: $featureSample) @include(if: $totals) {
    issueCount
    nodes { ... on PullRequest {
      title body repository { nameWithOwner visibility }
      labels(first: 30) { nodes { name } }
    } }
  }
}`;

export const changeHistoryQuery = `query ChangeHistory(
  $owner: String!, $name: String!, $author: ID!, $from: GitTimestamp!, $through: GitTimestamp!,
  $revision: String!, $cursor: String, $featureDetails: Boolean!
) {
  repository(owner: $owner, name: $name) {
    nameWithOwner visibility isEmpty
    object(expression: $revision) { ... on Commit {
      oid history(first: 100, after: $cursor, author: {id: $author}, since: $from, until: $through) {
        pageInfo { hasNextPage endCursor }
        nodes { oid committedDate additions deletions messageHeadline @include(if: $featureDetails) messageBody @include(if: $featureDetails) parents(first: 1) { totalCount } }
      }
    } }
  }
}`;
