import "@portfolio/design-tokens/tokens.css";
import "@portfolio/blog/styles.css";
import "./globals.css";
import "./figure/builder.css";
import "./cover/builder.css";
import type { Metadata } from "next";
import { IBM_Plex_Mono, VT323 } from "next/font/google";
import type { ReactNode } from "react";

// The same fonts as the site, so the preview is not just similar, it is the same.
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-plex-mono",
  display: "swap",
});
const vt323 = VT323({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-vt323",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Blog editor (local)",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={`${plexMono.variable} ${vt323.variable}`}>
      <body>{children}</body>
    </html>
  );
}
