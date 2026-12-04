"use client";

import { useEffect, useRef, useState } from "react";
import type { Metric, ProjectReplay, WrappedData } from "@/types/wrapped";
import { dateLabel, format, formatPercent } from "./story-panels";
import { CodeChanges } from "./change-report";
import { Mark } from "./replay-art";

function projectMetrics(project: ProjectReplay, data: WrappedData) {
  return [
    { label: "Commit contributions", local: project.commits, annual: data.commitContributions },
    { label: "PR contributions", local: project.pullRequests, annual: data.pullRequestContributions },
    { label: "Issues opened", local: project.issues, annual: data.issueContributions },
    { label: "Pull requests reviewed", local: project.reviewedPullRequests, annual: data.pullRequestReviewContributions },
  ];
}

function annualShare(local: Metric<number>, annual: Metric<number>) {
  if (local.status !== "complete" || annual.status !== "complete" || annual.value <= 0 || local.value > annual.value) return;
  const share = local.value * 100 / annual.value;
  return share > 0 && share < 0.05 ? "<0.1%" : formatPercent(share);
}

export function ProjectPage({ project, data, onClose }: { project: ProjectReplay; data: WrappedData; onClose: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const metrics = projectMetrics(project, data);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return <section className="project-page" aria-labelledby="project-heading">
    <header className="project-page-header frame">
      <span className="wordmark"><Mark/>GitReplay</span>
      <button type="button" className="return-link" onClick={onClose}>Back to replay</button>
    </header>
    <div className="project-page-inner frame">
      <div className="project-page-copy">
        <p className="eyebrow">Repository activity{project.private && " · Private"}</p>
        <p className="project-owner">{project.name.split("/")[0]}</p>
        <h1 id="project-heading" tabIndex={-1} ref={heading}>{project.name.split("/")[1]}</h1>
        <p className="project-attribution">Activity by @{data.profile.username} in {data.year}, through {dateLabel(data.dataCutoffDate)} UTC.</p>
        {project.createdThisYear.value === true && <p className="project-created">You created this repository in {data.year}.</p>}
        <a className="project-github-link" href={project.url} target="_blank" rel="noreferrer">Open on GitHub</a>
      </div>
      <div className="project-page-stats">
        <CodeChanges key={project.name} data={data} project={project.name}/>
        <h2 className="project-contribution-heading">Contributions by type</h2>
        <dl className="project-metrics">
          {metrics.map(({ label, local, annual }) => {
            const share = annualShare(local, annual);
            return <div key={label}>
              <dt>{label}{local.status === "partial" ? " (partial)" : ""}</dt>
              <dd data-unavailable={local.value === null}>{local.value === null ? "Unavailable" : format(local.value)}</dd>
              {share !== undefined && <dd className="project-share">
                {share} of your annual count
                <progress aria-hidden="true" max={annual.value ?? 1} value={local.value ?? 0}/>
              </dd>}
            </div>;
          })}
        </dl>
        {metrics.some(({ local }) => local.status === "unavailable") && <p>GitHub didn’t return every count for this repository.</p>}
      </div>
    </div>
  </section>;
}

type View = "all" | "commits" | "created";

export function RepositoriesPanel({ data, onProject }: { data: WrappedData; onProject: (project: ProjectReplay, trigger: HTMLButtonElement) => void }) {
  const [view, setView] = useState<View>("all");
  const [search, setSearch] = useState("");
  const projects = data.repositoryBreakdown?.value ?? [];
  const leading = data.mostContributedToRepositories.value?.[0];
  const commitTotal = data.commitContributions.value;
  const repoCount = data.commitRepositoryCount?.value ?? null;
  const hasCommits = projects.some(({ commits }) => (commits.value ?? 0) > 0);
  const hasCreated = projects.some(({ createdThisYear }) => createdThisYear.value === true);
  const filtered = projects.filter((project) => project.name.toLowerCase().includes(search.trim().toLowerCase())
    && (view === "all" || (view === "commits" ? (project.commits.value ?? 0) > 0 : project.createdThisYear.value === true)));
  const title = view === "commits" ? "By commit contributions" : view === "created" ? "Created this year" : "Choose a project";

  return <div className="interactive-panel repositories-panel">
    <div className="panel-heading"><div><p className="panel-label">Repository index</p><h3>{title}</h3></div></div>
    {(hasCommits || hasCreated) && <div className="mode-switch" aria-label="Repository view">
      <button type="button" aria-pressed={view === "all"} onClick={() => setView("all")}>All projects</button>
      {hasCommits && <button type="button" aria-pressed={view === "commits"} onClick={() => setView("commits")}>Most commits</button>}
      {hasCreated && <button type="button" aria-pressed={view === "created"} onClick={() => setView("created")}>Created</button>}
    </div>}
    {projects.length > 5 && <label className="project-search">
      <span>Find a project</span>
      <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Repository name"/>
    </label>}
    {filtered.length > 0 ? <ul className="repository-index project-index" key={view} aria-label="Projects in this replay">
      {filtered.map((project) => <li key={project.name} data-motion-item={filtered.length <= 5 ? "" : undefined}>
        <button type="button" onClick={(event) => onProject(project, event.currentTarget)}>
          <span>{project.name}{project.private && <small className="repo-visibility">Private</small>}</span>
          <span className="project-action">Open report</span>
        </button>
      </li>)}
    </ul> : <p className="panel-note">No projects matched that filter.</p>}
    {view === "commits" && commitTotal && leading && leading.commits <= commitTotal ? <p className="panel-note">
      Your leading returned repository accounted for {formatPercent(leading.commits / commitTotal * 100)} of attributed commits
      {repoCount !== null ? ` across ${format(repoCount)} contributing repositories` : ""}.
    </p> : null}
    {data.repositoryBreakdown?.status === "partial" && <p className="panel-note">GitHub returned partial repository coverage.</p>}
  </div>;
}
