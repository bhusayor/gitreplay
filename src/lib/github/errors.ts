export const errorDetails = {
  invalid_input: [400, "Check the username, public email address, or year and try again."],
  not_found: [404, "This GitHub account is unavailable or could not be found."],
  email_not_found: [404, "No public GitHub account matched. Enter your GitHub username instead."],
  unsupported_account: [422, "Choose a personal GitHub account."],
  configuration_error: [503, "GitHub access is not configured correctly on this server."],
  invalid_credentials: [503, "GitHub rejected the server credentials."],
  sign_in_required: [401, "Connect your GitHub account to open your personal replay."],
  rate_limited: [429, "The request limit was reached. Try again later."],
  forbidden: [403, "GitHub has limited access to this resource."],
  timeout: [504, "GitHub took too long to respond. Try again shortly."],
  upstream_unavailable: [502, "GitHub is temporarily unavailable. Try again shortly."],
  invalid_upstream: [502, "GitHub returned data that could not be verified."],
} as const;

export type ErrorCode = keyof typeof errorDetails;
export type Failure = { ok: false; code: ErrorCode; retryAfter?: number };
export type Result<T> = Failure | { ok: true; value: T };

export function fail(code: ErrorCode, retryAfter?: number): Failure {
  return retryAfter === undefined ? { ok: false, code } : { ok: false, code, retryAfter };
}

export function success<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function normalizeHttpError(status: number, headers: Headers, message = "", now = Date.now()) {
  const exhausted = headers.get("x-ratelimit-remaining") === "0";
  const retry = headers.get("retry-after");
  if (status === 429 || (status === 403 && (exhausted || retry || /rate limit|abuse detection/i.test(message)))) {
    const reset = Number(headers.get("x-ratelimit-reset"));
    let seconds = 60;
    if (retry && /^\d+$/.test(retry)) seconds = Number(retry);
    else if (retry && Number.isFinite(Date.parse(retry))) seconds = (Date.parse(retry) - now) / 1000;
    else if (exhausted && reset > 0) seconds = reset - now / 1000;
    return fail("rate_limited", Math.max(1, Math.ceil(seconds)));
  }
  if (status === 401) return fail("invalid_credentials");
  if (status === 403 || status === 451) return fail("forbidden");
  if (status === 404 || status === 410) return fail("not_found");
  if (status === 408 || status === 504) return fail("timeout");
  return fail("upstream_unavailable");
}
