import type { NextRequest } from "next/server";
import { z } from "zod";
import { MIN_YEAR, annualWindow } from "@/lib/analytics/calendar";
import { admitRequest, readJsonBody, requestDeadline, resultResponse, serviceConfiguration } from "@/lib/github/api";
import { getChangeReport, repositoryName } from "@/lib/github/change-report";
import { fail } from "@/lib/github/errors";
import { getPersonalSession, privateHeaders } from "@/lib/github/personal-session";
import { usernameSchema } from "@/lib/validation/inputs";

const task = z.strictObject({ repo: repositoryName, revision: z.string().regex(/^[a-f\d]{40,64}$/i).optional(),
  cursor: z.string().min(1).max(256).optional(), retried: z.boolean().optional(),
}).refine(item => Boolean(item.cursor) === Boolean(item.revision));
const input = z.strictObject({
  username: usernameSchema, accountId: z.number().int().positive(), year: z.number().int().min(MIN_YEAR),
  through: z.iso.datetime(), visibility: z.enum(["public", "personal"]), project: repositoryName.optional(), pending: z.array(task).min(1).max(100).optional(),
});

export async function POST(request: NextRequest) {
  const blocked = admitRequest("changes");
  if (blocked) return resultResponse(blocked);
  const signal = requestDeadline(request);
  const parsed = input.safeParse(await readJsonBody(request, signal, 65536));
  if (!parsed.success) return resultResponse(fail("invalid_input"));
  const { username, accountId, year, through, visibility, project, pending } = parsed.data;
  if (project && pending?.some(task => task.repo !== project)) return resultResponse(fail("invalid_input"));
  const end = new Date(through);
  if (end.getUTCFullYear() !== year || end.getTime() > Date.now()) return resultResponse(fail("invalid_input"));
  const window = annualWindow(year, end);
  if (visibility === "personal") {
    const session = getPersonalSession(request);
    if (!session || accountId !== session.profile.accountId || username !== session.profile.username.toLowerCase()) {
      return privateHeaders(resultResponse(fail("sign_in_required")));
    }
    return privateHeaders(resultResponse(await getChangeReport(session.client, username, accountId, window, project, signal, pending)));
  }
  const config = serviceConfiguration();
  if (!config.ok) return resultResponse(config);
  return resultResponse(await getChangeReport(config.client, username, accountId, window, project, signal, pending));
}
