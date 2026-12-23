import About, { meta as about } from "@/content/about.mdx";
import Careers, { meta as careers } from "@/content/careers.mdx";
import Contact, { meta as contact } from "@/content/contact.mdx";
import Privacy, { meta as privacy } from "@/content/privacy.mdx";
import type { Panel } from "./desktop";
import { Jukebox } from "./jukebox";
import { PanelPage } from "./panel-page";
import { ProjectsPanel } from "./projects-panel";
import { BLOG_ID, JUKEBOX_ENABLED } from "./routes";

const ALL: Panel[] = [
  {
    id: "about",
    title: about.title,
    icon: about.icon ?? "👤",
    node: (
      <PanelPage id="about">
        <div className="blog-prose">
          <About />
        </div>
      </PanelPage>
    ),
    bare: true,
    width: 560,
    height: 500,
  },
  {
    id: "projects",
    title: "Projects",
    icon: "🗂️",
    node: (
      <PanelPage id="projects">
        <h1 className="blog-heading">Projects</h1>
        <p className="blog-intro">Things I've built. Each one has a game in the arcade.</p>
        <ProjectsPanel />
      </PanelPage>
    ),
    bare: true,
    width: 680,
    height: 580,
  },
  {
    id: "careers",
    title: careers.title,
    icon: careers.icon ?? "💼",
    node: (
      <PanelPage id="careers">
        <div className="blog-prose">
          <Careers />
        </div>
      </PanelPage>
    ),
    bare: true,
    width: 640,
    height: 560,
  },
  {
    id: "contact",
    title: contact.title,
    icon: contact.icon ?? "✉️",
    node: (
      <PanelPage id="contact">
        <div className="blog-prose">
          <Contact />
        </div>
      </PanelPage>
    ),
    bare: true,
    width: 560,
    height: 460,
  },
  {
    // Start menu only: it's there to be found, not to take a desktop icon.
    id: "privacy",
    title: privacy.title,
    icon: privacy.icon ?? "🔒",
    node: (
      <PanelPage id="privacy">
        <div className="blog-prose">
          <Privacy />
        </div>
      </PanelPage>
    ),
    bare: true,
    desktop: false,
    width: 600,
    height: 560,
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
    id: "browser",
    title: "Nightscape",
    icon: "🌐",
    app: "browser",
    group: "programs",
    bare: true,
    aliases: ["web", "www", "internet", "netscape", "nightscape", "navigator"],
    width: 860,
    height: 600,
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
    // Start menu and Alt+/ only.
    id: "shortcuts",
    title: "Shortcuts",
    icon: "⌨️",
    app: "shortcuts",
    group: "programs",
    desktop: false,
    dark: true,
    aliases: ["keys", "keyboard"],
    width: 460,
    height: 480,
  },
  {
    // A folder on the desktop: everything in the "diversions" group is inside.
    id: "diversions",
    title: "Diversions",
    icon: "📁",
    folder: "diversions",
    side: "right",
    dark: true,
    aliases: ["distractions", "folder"],
    width: 440,
    height: 340,
  },
  {
    id: "arcade",
    title: "Arcade",
    icon: "🕹️",
    app: "arcade",
    group: "diversions",
    desktop: false,
    dark: true,
    aliases: ["games", "cabinet"],
    width: 660,
    height: 620,
  },
  {
    id: "jukebox",
    title: "Jukebox",
    icon: "📻",
    node: <Jukebox />,
    group: "diversions",
    desktop: false,
    width: 380,
    height: 460,
  },
  {
    id: "snake",
    title: "Neon Snake",
    icon: "🐍",
    app: "snake",
    dark: true,
    group: "diversions",
    desktop: false,
    width: 430,
    height: 540,
  },
  {
    id: "invaders",
    title: "Vector Invaders",
    icon: "👾",
    app: "invaders",
    dark: true,
    group: "diversions",
    desktop: false,
    width: 520,
    height: 540,
  },
  {
    id: "matrix",
    title: "Matrix",
    icon: "🟩",
    app: "matrix",
    group: "diversions",
    desktop: false,
    width: 540,
    height: 420,
  },
  {
    id: "hacker",
    title: "H4CK.EXE",
    icon: "💾",
    app: "hacker",
    group: "diversions",
    desktop: false,
    width: 640,
    height: 460,
  },
  {
    id: "trophies",
    title: "Secrets",
    icon: "🗝️",
    app: "trophies",
    group: "diversions",
    desktop: false,
    dark: true,
    secret: true,
    width: 480,
    height: 520,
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
