import { expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/github/changes/route";
import { getChangeReport } from "@/lib/github/change-report";
import { createGitHubClient } from "@/lib/github/client";
import { annualWindow } from "@/lib/analytics/calendar";
import { classicToken, syntheticRepo } from "./fixtures/github";

const window = annualWindow(2024, new Date("2025-02-11T00:00:00Z"));
const login = "fixture-dev";
const commit = { oid: "a".repeat(40), committedDate: window.from, additions: 24, deletions: 6,
  parents: { totalCount: 1 }, messageHeadline: "feat(editor): Side-by-side diffs (#17)" };
const description = [
  "## Summary",
  "",
  "Compare two revisions in a split editor. " + "The left pane follows the selected baseline, and the right pane shows the active revision. ".repeat(4),
  "",
  "- Keep both scroll positions in sync.",
  "- Jump straight to a changed line.",
  "",
  "Closes #22",
].join("\n");
const pr = { title: "Side-by-side diffs", number: 17, url: syntheticRepo.url + "/pull/17",
  body: `<!-- Please describe the change -->\n${description}`,
  labels: { nodes: [{ name: "enhancement" }] }, repository: syntheticRepo };
function scope(total = 1) {
  return { user: { id: "fixture-node", databaseId: 123, contributionsCollection: {
    totalRepositoriesWithContributedCommits: total, commitContributionsByRepository: [{ repository: syntheticRepo }],
  } }, opened: { issueCount: 1 }, merged: { issueCount: 2, nodes: [pr] } };
}
function history(nodes: typeof commit[], cursor: string | null = null) {
  return { repository: { ...syntheticRepo, isEmpty: false, object: { oid: "f".repeat(40), history: {
    nodes, pageInfo: { hasNextPage: cursor !== null, endCursor: cursor },
  } } } };
}
function clientFor(...pages: object[]) {
  const request = vi.fn<typeof fetch>(async url => String(url).endsWith("rate_limit")
    ? Response.json({}, { headers: { "x-oauth-scopes": "" } }) : Response.json({ data: pages.shift() }));
  return { client: createGitHubClient(classicToken, request), request };
}
it("pins pagination to one revision, excludes merges and out-of-window commits, and extracts feature descriptions", async () => {
  const direct = { ...commit, oid: "b".repeat(40), messageHeadline: "feat!: Keyboard navigation", messageBody: "Use arrow keys to move through the editor." };
  const {client, request} = clientFor(scope(), history([commit, { ...commit, oid: "c".repeat(40), parents: { totalCount: 2 } }], "next"),
    history([commit, direct, { ...commit, oid: "d".repeat(40), committedDate: "2025-01-01T00:00:00Z" }]));
  const r = await getChangeReport(client, login, 123, window, syntheticRepo.nameWithOwner, new AbortController().signal);
  expect(r).toMatchObject({ok:true,value:{linesAdded:{value:48,status:"complete"},linesRemoved:{value:12},opened:{value:1},merged:{value:2},
    commitsRead:2, features:[{title:"Side-by-side diffs",description},{title:"Keyboard navigation",description:"Use arrow keys to move through the editor."}]}});
  const vars = request.mock.calls.slice(1).map(call => JSON.parse(String(call[1]?.body)).variables);
  expect(vars[0].opened).toContain("repo:fixture-dev/demo created:2024-01-01T00:00:00Z..2024-12-31T23:59:59Z");
  expect(vars[0].merged).toContain("is:merged merged:");
  expect(vars[2]).toMatchObject({cursor:"next",revision:"f".repeat(40),author:"fixture-node"});
});
it("retains a lower bound when discovery or pagination is incomplete", async () => {
  const {client} = clientFor(scope(2), history([commit], "next"), {repository:null});
  const r = await getChangeReport(client, login, 123, window, undefined, new AbortController().signal);
  expect(r).toMatchObject({ok:true,value:{linesAdded:{value:24,status:"partial"},features:[]}});
});
it("distinguishes unreadable history from a verified empty repository", async () => {
  for (const [repository, value] of [[null,null],[{...syntheticRepo,isEmpty:true,object:null},0]] as const) {
    const {client} = clientFor(scope(), {repository});
    expect(await getChangeReport(client, login, 123, window, syntheticRepo.nameWithOwner, new AbortController().signal))
      .toMatchObject({ok:true,value:{linesAdded:{value},merged:{value:2}}});
  }
});
it("keeps unexpected non-public changes out of public reports", async () => {
  const data = scope();
  const {client} = clientFor({...data,merged:{issueCount:1,nodes:[{...pr, repository:{...syntheticRepo,visibility:"PRIVATE"}}]}},
    {repository:{...history([commit]).repository,visibility:"PRIVATE"}});
  const r = await getChangeReport(client, login, 123, window, syntheticRepo.nameWithOwner, new AbortController().signal);
  expect(r).toMatchObject({ok:true,value:{linesAdded:{value:null}, features:[]}});
});
it("rejects personal change requests without a session and rejects malformed repository names", async () => {
  const body = { username:login,accountId:123,year:2024,through:window.through,visibility:"personal" };
  const post = (input: object) => POST(new NextRequest("http://localhost/api/github/changes", {
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input),
  }));
  expect((await post(body)).status).toBe(401);
  expect((await post({...body,project:"owner/.."})).status).toBe(400);
});

it("returns a bounded continuation and combines pages without counting the same commit twice", async () => {
  const { changeTotals } = await import("@/lib/analytics/change-totals");
  const pages = Array.from({length:12}, (_, i) => history([commit], String(i + 1)));
  const {client} = clientFor(scope(), ...pages);
  const batch = await getChangeReport(client, login, 123, window, syntheticRepo.nameWithOwner, new AbortController().signal);
  expect(batch.ok).toBe(true);
  if (!batch.ok) throw Error(batch.code);
  expect(batch.value.pending).toEqual([{repo:syntheticRepo.nameWithOwner, revision:"f".repeat(40), cursor:"12"}]);
  const totals = changeTotals();
  expect(totals.add(batch.value).linesAdded).toMatchObject({status:"partial",value:24});
  const next = clientFor({user:{id:"fixture-node",databaseId:123}}, history([commit, {...commit, oid:"e".repeat(40)}]));
  const last = await getChangeReport(next.client, login, 123, window, syntheticRepo.nameWithOwner, new AbortController().signal, totals.pending);
  if (!last.ok) throw Error(last.code);
  expect(totals.add(last.value)).toMatchObject({commitsRead:2,repositoriesRead:1,linesAdded:{value:48,status:"complete"},
    linesRemoved:{value:12},opened:{value:1},merged:{value:2}});
});
