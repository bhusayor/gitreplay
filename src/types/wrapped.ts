export type PublicProfile = {
  accountId: number;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  profileUrl: string;
  createdAt: string | null;
};

export type Metric<T> =
  | { value: T; provenance: "measured" | "derived" | "estimated"; status: "complete" | "partial" }
  | { value: null; provenance: "unavailable"; status: "unavailable" };

export type Day = { date: string; count: number };
export type Month = { month: string; count: number };
export type Repository = { name: string; url: string; private?: true };
export type RankedRepository = Repository & { commits: number };
export type ProjectReplay = Repository & {
  commits: Metric<number>;
  pullRequests: Metric<number>;
  issues: Metric<number>;
  reviewedPullRequests: Metric<number>;
  createdThisYear: Metric<boolean>;
};

export type WrappedData = {
  schemaVersion: 1;
  visibility: "public" | "personal";
  profile: PublicProfile;
  year: number;
  dataCutoffDate: string;
  sourceWindow: { from: string; through: string };
  observedAt: string;
  totalVisibleContributions: Metric<number>;
  commitContributions: Metric<number>;
  commitRepositoryCount?: Metric<number>;
  pullRequestContributions: Metric<number>;
  issueContributions: Metric<number>;
  pullRequestReviewContributions: Metric<number>;
  repositoryContributions: Metric<number>;
  restrictedContributionCount: Metric<number>;
  repositoriesCreated: Metric<Repository[]>;
  repositoryBreakdown?: Metric<ProjectReplay[]>;
  dailyContributions: Metric<Day[]>;
  monthlyContributions: Metric<Month[]>;
  mostActiveMonth: Metric<Month | null>;
  mostActiveDay: Metric<Day | null>;
  longestStreak: Metric<number>;
  activeCodingDays: Metric<number>;
  weekendContributionPercentage: Metric<number | null>;
  mostContributedToRepositories: Metric<RankedRepository[]>;
  estimatedRepositoryLanguages: Metric<{
    distribution: { language: string; percentage: number }[];
    repositoriesCovered: number;
    commitsCovered: number;
    totalCommitContributions: number | null;
  }>;
  completeness: { status: "complete" | "partial"; notes: string[] };
};

export type FeatureChange = { title: string; description: string | null; kind?: "update" };
export type ChangeReport = {
  linesAdded: Metric<number>;
  linesRemoved: Metric<number>;
  opened: Metric<number>;
  merged: Metric<number>;
  commitsRead: number;
  repositoriesRead: number;
  features: FeatureChange[];
};

export type HistoryTask = { repo: string; revision?: string; cursor?: string; retried?: boolean };
export type ChangeBatch = ChangeReport & {
  pending: HistoryTask[];
  incomplete: boolean;
  repositories: string[];
  diffs: [string, number, number][];
};
