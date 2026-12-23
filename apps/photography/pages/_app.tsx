import type { AppProps } from "next/app";
import { Baskervville } from "next/font/google";
import Head from "next/head";
import { useRouter } from "next/router";

import "../styles/globals.css";

import { Analytics } from "@vercel/analytics/react";
import { twMerge } from "tailwind-merge";

import { CookieBanner } from "../src/components/consent";
import { Header } from "../src/components/header";
import { Link } from "../src/components/link";

const baskerville = Baskervville({
  weight: ["400"],
  subsets: ["latin"],
  variable: "--font-baskerville",
});

export default function MyApp({ Component, pageProps }: AppProps) {
  const { pathname } = useRouter();
  const isGallery = pathname === "/gallery";
  // The landing is a full-bleed dark splash (see pages/index) — like the
  // gallery it floats a transparent header and owns its own layout.
  const isSplash = pathname === "/";

  return (
    <div
      className={twMerge(baskerville.variable, "font-sans", isGallery && "h-dvh overflow-hidden")}
    >
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        {/* Per-route, so Safari's toolbar doesn't tint cream over the dark splash. */}
        <meta name="theme-color" content={isSplash ? "#0d0b0a" : "#f5f2ea"} />
      </Head>
      <Header transparent={isGallery || isSplash} />
      <main className={isGallery ? "h-full" : isSplash ? "" : "mx-auto max-w-6xl px-6 pb-16 pt-24"}>
        <Component {...pageProps} />
      </main>
      {/* The splash has its own link and the gallery has no room: both reach
          it through the cookie banner too. */}
      {!isGallery && !isSplash && (
        <footer className="pb-16 text-center text-sm opacity-60">
          <Link href="/privacy" className="hover:underline">
            Privacy
          </Link>
        </footer>
      )}
      <CookieBanner />
      <Analytics />
    </div>
  );
}
