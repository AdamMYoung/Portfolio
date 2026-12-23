import type { ReactNode } from "react";

import { PAGE_TITLES, Seo } from "../src/components/seo";

// Every statement here has to match what the code does: update it with any
// change to analytics, hearts, hosting or what's kept in the browser.

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-8">
    <h2 className="text-xl">{title}</h2>
    <div className="mt-3 space-y-3 leading-relaxed text-black/70">{children}</div>
  </section>
);

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} className="underline underline-offset-2">
    {children}
  </a>
);

export default function Privacy() {
  return (
    <>
      <Seo
        title={PAGE_TITLES.privacy}
        description="What photography.adammyoung.com collects, why, and your rights."
        path="/privacy"
      />

      <article
        className="mx-auto max-w-2xl"
        style={{ fontFamily: "var(--font-baskerville), Georgia, serif" }}
      >
        <h1 className="text-3xl">Privacy</h1>
        <p className="mt-4 leading-relaxed text-black/70">
          This is what photography.adammyoung.com collects, and why. It's run by me, Adam Young.
          There are no accounts, no adverts and no forms, and I don't sell anything on.
        </p>

        <Section title="What's collected">
          <p>
            <strong>Analytics, only if you accept.</strong> I use PostHog to count visits and see
            what gets used: pages viewed, photographs opened, how the gallery is used and errors the
            site runs into. It also records clicks and form interactions automatically, including
            the label of the thing clicked, and may record page speed. It doesn't record your
            screen. PostHog receives your IP address and browser details, and stores a cookie and a
            local storage entry in your browser. Until you accept, it isn't loaded at all.
          </p>
          <p>
            <strong>Visit counts, always.</strong> Vercel Web Analytics counts page views without
            cookies: the page, where you came from, and rough details such as country and type of
            device.
          </p>
          <p>
            <strong>Hearts.</strong> If you leave a heart on a photograph, one is added to that
            photograph's total, which isn't linked to you. To stop the count being flooded, a
            scrambled form of your IP address is kept for about a minute.
          </p>
          <p>
            <strong>Hosting logs.</strong> Vercel hosts the site and logs requests, including your
            IP address, to run it and keep it secure.
          </p>
        </Section>

        <Section title="Kept in your browser only">
          <p>
            Your cookie choice and the list of photographs you've given a heart are saved in your
            browser.
          </p>
        </Section>

        <Section title="Why I'm allowed to">
          <p>
            <strong>Consent</strong> for PostHog and its cookie. You can change your mind at any
            time with the Cookies button in the bottom corner.
          </p>
          <p>
            <strong>Legitimate interests</strong> for the cookieless visit counts, the hearts and
            their limit, and the hosting logs: knowing the site works and is used, and keeping it
            secure.
          </p>
        </Section>

        <Section title="Who handles it">
          <p>
            Vercel (hosting and Web Analytics), PostHog (analytics, if accepted), Upstash (the heart
            totals and the short-lived limit) and Cloudflare (storage for the photographs). They may
            handle data outside the UK.
          </p>
        </Section>

        <Section title="Your rights">
          <p>
            You can ask to see, correct or delete what I hold about you, ask me to restrict or stop
            using it, ask for a copy to take elsewhere, or withdraw consent. Message me on{" "}
            <Out href="https://twitter.com/AdamMYoung_">X</Out> or{" "}
            <Out href="https://www.instagram.com/adammyoung_/">Instagram</Out>, or use the details
            on <Out href="https://www.adammyoung.com/contact">my contact page</Out>.
          </p>
          <p>
            If you're unhappy with the answer, you can complain to the Information Commissioner's
            Office at <Out href="https://ico.org.uk/make-a-complaint/">ico.org.uk</Out>.
          </p>
        </Section>
      </article>
    </>
  );
}
