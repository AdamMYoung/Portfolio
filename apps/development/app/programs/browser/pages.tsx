"use client";

import { PixelArt } from "@portfolio/games/pixel-art";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { EXTRAS, type ProjectSlug } from "../../project-extras";
import { findSecret, found } from "../../secrets";
import { count, getCounts, getEntries, sign } from "../../shared/client";
import { clean, type Entry, NAME_MAX, refusal, TEXT_MAX } from "../../shared/rules";
import { search, searchUrl } from "./nav";

/** The made-up web. Links are buttons carrying `data-to` (a page here),
 *  `data-open` (a real page, opened in its own window) or `data-cart` (a game);
 *  the browser handles the clicks and shows the target in its status bar. */

type Files = Record<string, string>;
type PageProps = { files: Files; query: URLSearchParams; go: (url: string) => void };

export function To({
  to,
  children,
  className,
}: {
  to: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button type="button" className={className ?? "nv-a"} data-to={to}>
      {children}
    </button>
  );
}
const Open = ({ path, children }: { path: string; children: ReactNode }) => (
  <button type="button" className="nv-a" data-open={path}>
    {children}
  </button>
);

function SearchBox({ go, initial = "" }: { go: PageProps["go"]; initial?: string }) {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    if (q) go(searchUrl(q));
  };
  return (
    <form className="nv-search" onSubmit={submit}>
      <input
        name="q"
        defaultValue={initial}
        aria-label="Search"
        autoComplete="off"
        maxLength={80}
      />
      <button type="submit" className="rd-btn">
        Ask Adam
      </button>
    </form>
  );
}

/* ---- home.ay --------------------------------------------------------- */

const SITES = Object.entries(EXTRAS) as [ProjectSlug, (typeof EXTRAS)[ProjectSlug]][];
const NAMES: Record<ProjectSlug, string> = {
  trailwise: "TrailWise",
  byhand: "ByHand",
  chronicle: "Chronicle",
  photography: "Photography",
  blurdle: "Blurdle",
};

function Home({ files, go }: PageProps) {
  const posts = Object.entries(files)
    .filter(([f]) => f.startsWith("blog/"))
    .map(([f, body]) => ({
      path: `/${f.replace(/\.md$/, "")}`,
      title: /^#\s+(.+)$/m.exec(body)?.[1] ?? f,
      date: /^\d{4}-\d{2}-\d{2}/m.exec(body)?.[0] ?? "",
    }))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);
  return (
    <div className="nv-page nv-home">
      <h1>Home.ay</h1>
      <p className="nv-lede">Your portal to the World Wide Web.</p>
      <SearchBox go={go} />
      <div className="nv-cols">
        <section>
          <h2>Sites I built</h2>
          <ul className="nv-tiles">
            {SITES.map(([slug, x]) => (
              <li key={slug}>
                <To to={`http://${x.web}/`} className={`nv-tile accent--${slug}`}>
                  <PixelArt name={x.art} className="nv-tile__art" />
                  <span>{NAMES[slug]}</span>
                </To>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Around the web</h2>
          <ul>
            <li>
              <To to="http://geopages.ay/~adam">Adam's Home Page</To>
            </li>
            <li>
              <To to="http://guestbook.ay/">Sign the guestbook</To>
            </li>
            <li>
              <To to="https://apple.com/">apple.com</To>, <To to="https://bbc.co.uk/">bbc.co.uk</To>
              , <To to="https://nasa.gov/">nasa.gov</To>
            </li>
            <li>
              <To to="about:nightscape">About Nightscape</To>
            </li>
          </ul>
          {posts.length ? (
            <>
              <h2>Headlines</h2>
              <ul>
                {posts.map((p) => (
                  <li key={p.path}>
                    <Open path={p.path}>{p.title}</Open>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      </div>
      <p className="nv-foot">Best viewed in Nightscape Navigator at 800×600.</p>
    </div>
  );
}

/* ---- search.ay --------------------------------------------------------- */

function Search({ files, query, go }: PageProps) {
  const q = query.get("q") ?? "";
  const hits = search(files, q);
  return (
    <div className="nv-page">
      <h1>Ask Adam</h1>
      <SearchBox key={q} go={go} initial={q} />
      <p className="nv-dim">
        {hits.length
          ? `${hits.length} ${hits.length === 1 ? "result" : "results"}, from everything on this site.`
          : q
            ? `Nothing here mentions “${q}”. Try hiking, Postgres or Vercel.`
            : "Searches everything on this site: pages, projects and posts."}
      </p>
      <ol className="nv-hits">
        {hits.map((h) => (
          <li key={h.title + h.path}>
            <Open path={h.path}>{h.title}</Open>
            <p>{h.snippet}</p>
            <span className="nv-dim">www.adammyoung.com{h.path}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---- the projects' own pages ------------------------------------------------ */

const RETRO: Record<ProjectSlug, { tag: string; body: string[]; real: string }> = {
  trailwise: {
    tag: "~*~ Log your hikes on the information superhighway ~*~",
    body: [
      "Welcome, fellow rambler! Record every summit you've bagged, plan your next trip and keep a list of your gear.",
      "NEW: maps! Please allow twenty minutes for each one to load.",
    ],
    real: "https://www.trailwise.io/",
  },
  byhand: {
    tag: "=== A directory of shops where everything is made by hand ===",
    body: [
      "Every shop is checked by a REAL PERSON before it goes in the directory. That person has a fax machine.",
      "Makers: post us photographs of how your work is made. Please don't fold them.",
    ],
    real: "https://byhand.studio/",
  },
  chronicle: {
    tag: "A free symptom diary. No sign-up. Nothing leaves your computer.",
    body: [
      "Keep your food, headache and pain diaries in one place, and print a one-page report to take to your GP.",
      "Your entries are saved on YOUR machine. We couldn't read them if we wanted to.",
    ],
    real: "https://chronicle.adammyoung.com/",
  },
  photography: {
    tag: "** A gallery you can WALK AROUND (requires a 3D accelerator) **",
    body: [
      "Wander the corridors, step up to a picture, read its placard. Leave a heart on the ones you like.",
      "Pictures are scanned at a stunning 72 dpi.",
    ],
    real: "https://photography.adammyoung.com/",
  },
  blurdle: {
    tag: "Guess the picture! It isn't your monitor. It really is blurred.",
    body: [
      "A new blurry picture every day. Five tries. Every miss makes it sharper.",
      "Tip: squinting is allowed and, frankly, encouraged.",
    ],
    real: "https://blurdle.fun/",
  },
};

function Project({ slug }: { slug: ProjectSlug }) {
  const x = EXTRAS[slug];
  const r = RETRO[slug];
  const i = SITES.findIndex(([s]) => s === slug);
  const at = (n: number) => `http://${SITES[(i + n + SITES.length) % SITES.length]?.[1].web}/`;
  return (
    <div className={`nv-page nv-retro accent--${slug}`}>
      <PixelArt name={x.art} className="nv-retro__art" />
      <h1>{NAMES[slug]}</h1>
      <p className="nv-retro__tag">{r.tag}</p>
      <hr />
      {r.body.map((p) => (
        <p key={p}>{p}</p>
      ))}
      <p className="nv-retro__links">
        <To to={r.real} className="rd-btn">
          Enter site
        </To>{" "}
        <button type="button" className="rd-btn" data-cart={x.cart}>
          Play {x.game}
        </button>{" "}
        <button type="button" className="rd-btn" data-open="/projects">
          How it's built
        </button>
      </p>
      <hr />
      <p className="nv-ring">
        This site is a member of the <strong>Things Adam Made</strong> webring
        <br />[ <To to={at(-1)}>&lt;&lt; prev</To> | <To to="http://home.ay/">home</To> |{" "}
        <To to={at(1)}>next &gt;&gt;</To> ]
      </p>
    </div>
  );
}

/* ---- geopages.ay/~adam -------------------------------------------------- */

const DODGES = [
  { left: "50%", top: "3.5rem" },
  { left: "6%", top: "9rem" },
  { left: "42%", top: "15rem" },
  { left: "20%", top: "5rem" },
];

/** A pop-up that dodges its own close button, but only four times: then it
 *  gives in. The keyboard always wins on the first go. */
function Popup() {
  const [open, setOpen] = useState(true);
  const [n, setN] = useState(0);
  if (!open) return null;
  const close = () => {
    setOpen(false);
    findSecret("visitor");
  };
  return (
    <div className="nv-popup" style={DODGES[n % DODGES.length]} role="note" aria-label="Pop-up">
      <div className="nv-popup__bar">
        <span>CONGRATULATIONS!!!</span>
        <button
          type="button"
          aria-label="Close pop-up"
          onPointerDown={(e) => {
            if (n >= DODGES.length) return;
            e.preventDefault();
            setN(n + 1);
          }}
          onClick={(e) => {
            // detail 0 is the keyboard.
            if (e.detail === 0 || n >= DODGES.length) close();
          }}
        >
          ×
        </button>
      </div>
      <p>
        You are visitor <strong>1,000,000</strong>! You have won nothing at all.
      </p>
      <p className="nv-dim">{["", "Too slow!", "Nope!", "So close!", "Fine. Take it."][n]}</p>
    </div>
  );
}

/** Counted once a visit, by whichever look at the page comes first. */
let visit: Promise<number | null> | null = null;
function visitorNumber(): Promise<number | null> {
  visit ??= (async () => {
    try {
      if (sessionStorage.getItem("ay-counted")) return (await getCounts())?.visitors ?? null;
      const n = await count("visitors");
      if (n !== null) sessionStorage.setItem("ay-counted", "1");
      return n;
    } catch {
      return null;
    }
  })();
  return visit;
}

function Odometer() {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    visitorNumber().then((v) => {
      if (live) setN(v);
    });
    return () => {
      live = false;
    };
  }, []);
  return <span className="nv-odo">{n === null ? "0999999" : String(n).padStart(7, "0")}</span>;
}

function Adam() {
  return (
    <div className="nv-page nv-geo">
      <Popup />
      <p className="nv-geo__stripe" aria-hidden="true" />
      <h1>Adam's Home Page!!</h1>
      <p>
        <strong>UNDER CONSTRUCTION</strong> since before it was cool
      </p>
      <p className="nv-geo__stripe" aria-hidden="true" />
      <p>Hi!! Welcome to my corner of cyberspace. My hobbies are:</p>
      <ul>
        <li>
          Hiking (see <To to="http://trailwise.ay/">my hiking page</To>)
        </li>
        <li>
          Photos (see <To to="http://photos.ay/">my photo page</To>)
        </li>
        <li>Running (occasionally)</li>
        <li>Making a small computer inside a big computer</li>
      </ul>
      <p>
        <PixelArt name="walk1" className="nv-geo__cat" /> this is the site cat. it lives on the
        desktop when nobody's looking
      </p>
      <p>
        Visitors: <Odometer />
      </p>
      <p>
        <To to="http://guestbook.ay/">Sign my guestbook</To> |{" "}
        <button type="button" className="nv-a" data-open="/contact">
          E-mail me
        </button>{" "}
        |{" "}
        <button type="button" className="nv-a" data-open="/careers">
          My CV
        </button>
      </p>
    </div>
  );
}

/* ---- guestbook.ay -------------------------------------------------------- */

/** Entries signed while the shared book couldn't be reached. */
const GUESTBOOK = "ay-guestbook";
const REGULARS: Entry[] = [
  {
    id: "clip",
    name: "xX_paperclip_Xx",
    text: "It looks like you're writing a guestbook. Need help?",
    at: "",
  },
  { id: "test2", name: "webmaster", text: "test 2 (it works!!)", at: "" },
  { id: "test", name: "webmaster", text: "test", at: "" },
];
function readEntries(): Entry[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(GUESTBOOK) ?? "[]");
    return Array.isArray(v)
      ? v.filter((e): e is Entry => typeof e?.name === "string" && typeof e?.text === "string")
      : [];
  } catch {
    return [];
  }
}
function when(at: string): string {
  const d = new Date(at);
  return Number.isNaN(d.getTime())
    ? at
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function Guestbook() {
  // null: still asking. false: no shared book, so this browser keeps its own.
  const [book, setBook] = useState<Entry[] | null | false>(null);
  const [mine, setMine] = useState(readEntries);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    getEntries().then((e) => {
      if (live) setBook(e ?? false);
    });
    return () => {
      live = false;
    };
  }, []);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = clean(data.get("name"), NAME_MAX) || "anonymous";
    const text = clean(data.get("text"), TEXT_MAX);
    const no = refusal(name, text);
    if (no) return setNote(no);
    if (book === false) {
      const next = [
        { id: `${Date.now()}`, name, text, at: new Date().toISOString() },
        ...mine,
      ].slice(0, 20);
      setMine(next);
      try {
        localStorage.setItem(GUESTBOOK, JSON.stringify(next));
      } catch {}
    } else {
      setBusy(true);
      const reply = await sign(name, text);
      setBusy(false);
      if (!reply) return setNote("The guestbook didn't answer. Try again in a moment.");
      if ("error" in reply) return setNote(reply.error);
      setBook((b) => [reply.entry, ...(b || [])]);
    }
    setNote("Signed. Thank you!");
    form.reset();
  };

  return (
    <div className="nv-page">
      <h1>Guestbook</h1>
      <p className="nv-dim">
        {book === false
          ? "The shared book is closed at the moment, so only you will see what you write."
          : "Everyone who visits can read this, so leave out anything private."}
      </p>
      <form className="nv-sign" onSubmit={submit}>
        <input
          name="name"
          placeholder="Your handle"
          aria-label="Your handle"
          autoComplete="off"
          maxLength={NAME_MAX}
        />
        <textarea
          name="text"
          placeholder="Say something nice"
          aria-label="Message"
          rows={2}
          maxLength={TEXT_MAX}
        />
        <button type="submit" className="rd-btn" disabled={busy || book === null}>
          {busy ? "Signing…" : "Sign it"}
        </button>
        <p role="status">{note}</p>
      </form>
      <ul className="nv-entries">
        {[...(book || mine), ...REGULARS].map((e) => (
          <li key={e.id}>
            <strong>{e.name}</strong> <span className="nv-dim">{when(e.at)}</span>
            <p>{e.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---- basement.ay ------------------------------------------------------------ */

/** Yr Wyddfa's height, which the arcade's Peak Bagger will also tell you. */
const CODE = "1085";

function Basement() {
  const [open, setOpen] = useState(() => found().includes("basement"));
  const [wrong, setWrong] = useState(false);
  const tryCode = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const ok = new FormData(e.currentTarget).get("code") === CODE;
    setWrong(!ok);
    if (!ok) return;
    setOpen(true);
    findSecret("basement");
  };
  return (
    <div className="nv-page nv-basement">
      <h1>{open ? "The basement" : "A locked door"}</h1>
      {open ? (
        <>
          <p>It smells of warm dust and old magazines. A shelf. A dead plant. A beige computer.</p>
          <p>There's a floppy disk in the drive. The label, in biro:</p>
          <p className="nv-label">mount /dev/fd0</p>
          <p className="nv-dim">There's a terminal upstairs.</p>
        </>
      ) : (
        <>
          <p>You shouldn't be down here. There's a keypad, and a note taped above it:</p>
          <p className="nv-label">the top of Wales, in metres</p>
          <form onSubmit={tryCode} className="nv-search">
            <input
              name="code"
              inputMode="numeric"
              maxLength={4}
              size={6}
              aria-label="Keypad code"
              autoComplete="off"
            />
            <button type="submit" className="rd-btn">
              Try it
            </button>
          </form>
          <p role="status">{wrong ? "The keypad blinks red. Not that." : ""}</p>
        </>
      )}
    </div>
  );
}

/* ---- about: ----------------------------------------------------------------- */

function Void() {
  useEffect(() => {
    findSecret("void");
  }, []);
  return (
    <div className="nv-page nv-void">
      <p>.</p>
    </div>
  );
}

const About = () => (
  <div className="nv-page">
    <h1>Nightscape Navigator</h1>
    <p>Version 4.0, for {"AY//OS"}. Type an address, or some words to search with.</p>
    <p>
      Pages loading slowly? Choose a faster connection in the bottom corner. Press Alt and / for the
      keyboard shortcuts.
    </p>
    <blockquote>
      And the beast was hungry, and it asked for more memory, and more memory was given unto it; and
      still it was hungry. So they closed some tabs.
    </blockquote>
  </div>
);

export const NotFound = ({ what }: { what: string }) => (
  <div className="nv-page">
    <h1>404: wandered off</h1>
    <p>
      There's nothing at <code>{what}</code>. It may have moved, or it may never have been.
    </p>
    <p>
      <To to="http://home.ay/">Go home</To> or{" "}
      <button type="button" className="nv-a" data-cart="blurdle-8">
        play something instead
      </button>
      .
    </p>
  </div>
);

export const Refused = ({ host, href }: { host: string; href: string }) => (
  <div className="nv-page accent--trailwise">
    <h1>This page can't be displayed</h1>
    <p>
      <code>{host}</code> refused to connect. You can still open it in a new tab.
    </p>
    <p className="nv-retro__links">
      <a className="rd-btn" href={href} target="_blank" rel="noopener noreferrer">
        Open in new tab ↗
      </a>{" "}
      <To to="http://trailwise.ay/" className="rd-btn">
        Go to trailwise.ay
      </To>
    </p>
  </div>
);

/* ---- which page is where ------------------------------------------------------ */

export function Page({ host, path, ...props }: PageProps & { host: string; path: string }) {
  const project = SITES.find(([, x]) => x.web === host)?.[0];
  if (project) return <Project slug={project} />;
  switch (host) {
    case "home.ay":
    case "www.home.ay":
      return <Home {...props} />;
    case "search.ay":
      return <Search {...props} />;
    case "geopages.ay":
      return path.startsWith("/~adam") ? <Adam /> : <NotFound what={host + path} />;
    case "guestbook.ay":
      return <Guestbook />;
    case "basement.ay":
      return <Basement />;
    case "about:void":
      return <Void />;
    case "about:nightscape":
    case "about:":
      return <About />;
    case "about:blank":
      return <div className="nv-page" />;
    default:
      return <NotFound what={host.startsWith("about:") ? host : host + path} />;
  }
}

export function titleOfPage(url: string): string {
  if (url.startsWith("view-source:")) return "Source";
  if (url.startsWith("about:")) return url;
  const { hostname, searchParams } = new URL(url);
  if (hostname === "search.ay") return searchParams.get("q") || "Ask Adam";
  if (hostname === "home.ay") return "Home";
  const project = SITES.find(([, x]) => x.web === hostname)?.[0];
  return project ? NAMES[project] : hostname.replace(/^www\./, "");
}

/** "View source". Hand-written, and one of them has a loose thread in it. */
export function sourceOf(url: string): string {
  const title = titleOfPage(url);
  const doc = (body: string) =>
    `<HTML>\n<HEAD>\n  <TITLE>${title}</TITLE>\n  <META NAME="generator" CONTENT="Notepad, by candlelight">\n</HEAD>\n<BODY BGCOLOR="#0B0420" TEXT="#C8FFF4">\n${body}\n</BODY>\n</HTML>`;
  if (/^http:\/\/home\.ay\//.test(url))
    return doc(
      `  <H1><BLINK>Home.ay</BLINK></H1>\n  <TABLE BORDER=0 CELLPADDING=0>\n    <!-- spacer.gif goes here. and here. and here -->\n  </TABLE>\n\n  <!-- TODO before launch:\n         [x] visitor counter\n         [x] tell people to use 800x600\n         [ ] take http://basement.ay/ off the public internet\n         [ ] think of a better code for the door\n  -->`
    );
  if (/^http:\/\/basement\.ay\//.test(url))
    return doc(
      "  <!-- did you really think the code would be in here? -->\n  <!-- it's the same height it's always been. go and climb it -->"
    );
  if (url === "about:void") return "";
  if (/\.ay\//.test(url))
    return doc(
      `  <CENTER>\n    <H1>${title}</H1>\n    <MARQUEE>Welcome to ${title}</MARQUEE>\n    <!-- if you can read this you are my kind of person -->\n  </CENTER>`
    );
  return "<!-- The source of this page is not available. -->";
}
