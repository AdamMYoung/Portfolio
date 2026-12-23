import About, { meta as about } from "@/content/about.mdx";
import Careers, { meta as careers } from "@/content/careers.mdx";
import Contact, { meta as contact } from "@/content/contact.mdx";
import Privacy, { meta as privacy } from "@/content/privacy.mdx";
import type { Panel } from "./desktop";
import { Jukebox } from "./jukebox";
import { ProjectsPanel } from "./projects-panel";
import { BLOG_ID, JUKEBOX_ENABLED } from "./routes";

const ALL: Panel[] = [
  {
    id: "about",
    title: about.title,
    icon: about.icon ?? "👤",
    node: <About />,
    width: 520,
    height: 460,
  },
  {
    id: "projects",
    title: "Projects",
    icon: "🗂️",
    node: <ProjectsPanel />,
    width: 560,
    height: 520,
  },
  {
    id: "careers",
    title: careers.title,
    icon: careers.icon ?? "💼",
    node: <Careers />,
    width: 560,
    height: 520,
  },
  {
    id: "contact",
    title: contact.title,
    icon: contact.icon ?? "✉️",
    node: <Contact />,
    width: 480,
    height: 420,
  },
  {
    // Start menu only: it's there to be found, not to take a desktop icon.
    id: "privacy",
    title: privacy.title,
    icon: privacy.icon ?? "🔒",
    node: <Privacy />,
    desktop: false,
    width: 560,
    height: 520,
  },
  {
    // The body is whichever blog page is current: see Desktop.
    id: BLOG_ID,
    title: "Blog",
    icon: "📰",
    bare: true,
    aliases: ["posts"],
    width: 720,
    height: 560,
  },
  {
    id: "terminal",
    title: "Terminal",
    icon: "⌨️",
    app: "terminal",
    group: "programs",
    bare: true,
    aliases: ["term", "shell", "console"],
    width: 640,
    height: 420,
  },
  {
    id: "notepad",
    title: "Text Editor",
    icon: "📝",
    app: "notepad",
    group: "programs",
    desktop: false,
    bare: true,
    aliases: ["editor", "text", "texteditor", "text-editor", "notes"],
    width: 520,
    height: 400,
  },
  {
    id: "paint",
    title: "Paint",
    icon: "🎨",
    app: "paint",
    group: "programs",
    desktop: false,
    aliases: ["draw"],
    width: 680,
    height: 560,
  },
  {
    id: "calculator",
    title: "Calculator",
    icon: "🧮",
    app: "calculator",
    group: "programs",
    desktop: false,
    aliases: ["calc"],
    width: 300,
    height: 420,
  },
  {
    id: "oracle",
    title: "Oracle",
    icon: "🔮",
    app: "oracle",
    group: "programs",
    desktop: false,
    aliases: ["fortune", "8ball", "dice", "coin"],
    width: 380,
    height: 300,
  },
  {
    id: "display",
    title: "Display",
    icon: "🖼️",
    app: "display",
    group: "programs",
    desktop: false,
    aliases: ["themes", "settings"],
    width: 380,
    height: 400,
  },
  {
    id: "jukebox",
    title: "Jukebox",
    icon: "📻",
    node: <Jukebox />,
    side: "right",
    width: 380,
    height: 460,
  },
  {
    id: "snake",
    title: "Neon Snake",
    icon: "🐍",
    app: "snake",
    side: "right",
    width: 430,
    height: 540,
    disableOnTouch: true,
  },
  {
    id: "invaders",
    title: "Vector Invaders",
    icon: "👾",
    app: "invaders",
    side: "right",
    width: 520,
    height: 540,
    disableOnTouch: true,
  },
  {
    id: "matrix",
    title: "Matrix",
    icon: "🟩",
    app: "matrix",
    side: "right",
    width: 540,
    height: 420,
  },
  {
    id: "hacker",
    title: "H4CK.EXE",
    icon: "💾",
    app: "hacker",
    side: "right",
    width: 640,
    height: 460,
  },
];

export const PANELS = ALL.filter((p) => p.id !== "jukebox" || JUKEBOX_ENABLED);

/** What a desktop page itself renders; the desktop is in the root layout, which
 *  opens the window the URL names (and so puts it in the server-rendered HTML). */
export function DesktopPage() {
  return (
    <>
      <h1 className="sr-only">
        Adam Young — software engineer. Interactive CRT desktop portfolio.
      </h1>

      {/* No-JS / crawler fallback: the same content as plain flow. */}
      <noscript>
        <div className="noscript-fallback">
          <About />
          <hr />
          <ProjectsPanel />
          <hr />
          <Careers />
          <hr />
          <Contact />
          <hr />
          <Privacy />
          <hr />
          <p>
            <a href="/blog">Read the blog</a>
          </p>
        </div>
      </noscript>
    </>
  );
}
