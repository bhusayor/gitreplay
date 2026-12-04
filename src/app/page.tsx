import { ReplayApp } from "@/components/replay-app";
import { usernameSchema, yearSchema } from "@/lib/validation/inputs";
import { personalConfig } from "@/lib/github/personal-session";

export default async function Home({ searchParams }: {
  searchParams: Promise<{ user?: string | string[]; year?: string | string[]; personal?: string; connection?: string }>;
}) {
  const query = await searchParams;
  const now = new Date();
  const username = usernameSchema.safeParse(query.user);
  const year = yearSchema(now).safeParse(query.year);
  return <ReplayApp currentYear={now.getUTCFullYear()} connectEnabled={Boolean(personalConfig())}
    personalYear={query.personal === "1" && year.success ? year.data : undefined}
    connectionError={query.connection === "failed"} shared={username.success && year.success && query.personal !== "1"
    ? { username: username.data, year: year.data } : undefined}/>;
}
