import type { NextRequest } from "next/server";
import { admitRequest, requestDeadline, resultResponse } from "@/lib/github/api";
import { fail } from "@/lib/github/errors";
import { endPersonalSession, getPersonalSession, personalConfig, privateHeaders } from "@/lib/github/personal-session";
import { retrieveWrapped } from "@/lib/github/wrapped-service";
import { yearSchema } from "@/lib/validation/inputs";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const session = getPersonalSession(request);
  if (!session) return privateHeaders(resultResponse(fail("sign_in_required")));
  const blocked = admitRequest("personal");
  if (blocked) return privateHeaders(resultResponse(blocked));
  const now = new Date();
  const year = yearSchema(now).safeParse(request.nextUrl.searchParams.get("year") ?? undefined);
  if (!year.success) return privateHeaders(resultResponse(fail("invalid_input")));
  const result = await retrieveWrapped(session.client, session.profile, year.data, now, requestDeadline(request));
  return privateHeaders(resultResponse(!result.ok && result.code === "invalid_credentials" ? fail("sign_in_required") : result));
}

export function POST(request: NextRequest) {
  const config = personalConfig();
  if (!config || request.headers.get("origin") !== config.origin) return privateHeaders(resultResponse(fail("forbidden")));
  return endPersonalSession(request, config.origin);
}
