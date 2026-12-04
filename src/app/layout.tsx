import type { Metadata } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/dm-sans";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";
import "./replay-scroll.css";
import "./editorial.css";

export const metadata: Metadata = {
  title: "GitReplay · Your GitHub year in code",
  description: "Scroll through your year on GitHub with interactive charts, an original soundtrack, and a shareable recap.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
