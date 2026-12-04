export function replayEndpoint(username: string, year: number, visibility: "public" | "personal" = "public") {
  const path = visibility === "personal" ? "/api/github/personal" : `/api/wrapped/${encodeURIComponent(username)}`;
  return `${path}?year=${year}`;
}

export function publicSharePath(username: string, year: number) {
  return `/share/${encodeURIComponent(username)}?year=${year}`;
}
