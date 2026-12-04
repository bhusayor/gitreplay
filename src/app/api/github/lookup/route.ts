import { admitRequest, readLookupBody, requestDeadline, resultResponse, serviceConfiguration } from "@/lib/github/api";
import { fail, success } from "@/lib/github/errors";
import { lookupPublicEmail, lookupUsername } from "@/lib/github/rest";
import { lookupSchema } from "@/lib/validation/inputs";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const throttled = admitRequest("lookup");
  if (throttled) return resultResponse(throttled);
  const signal = requestDeadline(request);
  const input = lookupSchema.safeParse(await readLookupBody(request, signal));
  if (signal.aborted) return resultResponse(fail("timeout"));
  if (!input.success) return resultResponse(fail("invalid_input"));

  const config = serviceConfiguration();
  if (!config.ok) return resultResponse(config);
  if ("email" in input.data) {
    return resultResponse(await lookupPublicEmail(config.client, input.data.email, signal));
  }
  const profile = await lookupUsername(config.client, input.data.username, signal);
  return resultResponse(profile.ok ? success({ candidates: [profile.value], partial: false }) : profile);
}
