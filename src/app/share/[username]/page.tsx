import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SharedReplay } from "@/components/shared-replay";
import { usernameSchema, yearSchema } from "@/lib/validation/inputs";

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ year?: string | string[] }> };

async function shareInput({ params, searchParams }: Props) {
  const [route, search] = await Promise.all([params, searchParams]);
  const username = usernameSchema.safeParse(route.username);
  const year = yearSchema(new Date()).safeParse(search.year);
  if (!username.success || !year.success) notFound();
  return { username: username.data, year: year.data };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { username, year } = await shareInput(props);
  const title = `@${username} · GitReplay ${year}`;
  const description = `See @${username}’s public GitHub year in review, then create your own GitReplay.`;
  return { title, description, openGraph: { title, description } };
}

export default async function SharePage(props: Props) {
  return <SharedReplay {...await shareInput(props)}/>;
}
