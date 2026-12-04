import type { NextRequest } from "next/server";
import { resultResponse } from "@/lib/github/api";
import { fail } from "@/lib/github/errors";
import { finishConnection, personalConfig } from "@/lib/github/personal-session";

export const runtime = "nodejs";

export function GET(request: NextRequest) {
  const config = personalConfig();
  return config ? finishConnection(request, config) : resultResponse(fail("configuration_error"));
}
