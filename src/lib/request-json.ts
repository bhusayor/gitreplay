export async function requestJson<T>(path: string, options: RequestInit): Promise<T> {
  const response = await fetch(path, options);
  const body = await response.json();
  if (!response.ok) {
    if (response.status === 429) {
      const seconds = Number(response.headers.get("Retry-After"));
      throw new Error(seconds > 0 ? `Request limit reached. Try again in ${Math.ceil(seconds / 60)} min.` : "Request limit reached. Try again shortly.");
    }
    throw new Error(typeof body.error?.message === "string" ? body.error.message : "The request failed. Try again.");
  }
  return body;
}
