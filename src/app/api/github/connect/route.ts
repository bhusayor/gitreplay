import type { NextRequest } from "next/server";
import { admitRequest, resultResponse } from "@/lib/github/api";
import { fail } from "@/lib/github/errors";
import { beginConnection, personalConfig } from "@/lib/github/personal-session";
import { yearSchema } from "@/lib/validation/inputs";

export const runtime = "nodejs";

export function GET(request: NextRequest) {
  const blocked = admitRequest("connect");
  if (blocked) return resultResponse(blocked);
  const config = personalConfig();
  if (!config) return resultResponse(fail("configuration_error"));
  const year = yearSchema(new Date()).safeParse(request.nextUrl.searchParams.get("year") ?? undefined);
  return year.success ? beginConnection(request, config, year.data) : resultResponse(fail("invalid_input"));
}
