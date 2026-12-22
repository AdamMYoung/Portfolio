import { source, toMarkdown } from "../../markdown-source";
import { PROJECTS } from "../../projects-panel";
import { ROUTES } from "../../routes";
import { SITE_URL } from "../../site";

// Markdown for agents. proxy.ts rewrites `Accept: text/markdown` requests
// here; built once per route, straight from the MDX source.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return ROUTES.map((r) => ({ id: r.id }));
}

const PAGES = new Set(["about", "careers", "contact", "privacy"]);

async function projects() {
  const items = await Promise.all(
    PROJECTS.map(async ({ slug, meta }) =>
      [
        `## [${meta.title}](${meta.url})`,
        `_${meta.year}_`,
        meta.stack ? `Stack: ${meta.stack.join(", ")}` : "",
        toMarkdown(await source(`projects/${slug}.mdx`)),
      ]
        .filter(Boolean)
        .join("\n\n")
    )
  );
  return ["# Projects", ...items].join("\n\n");
}

type Props = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Props) {
  const { id } = await params;
  const route = ROUTES.find((r) => r.id === id);
  if (!route) return new Response("Not found", { status: 404 });

  const body =
    id === "projects"
      ? await projects()
      : PAGES.has(id)
        ? toMarkdown(await source(`${id}.mdx`))
        : // The games: nothing to read, just say what they are.
          `# ${route.title}\n\n${route.description} Interactive — open it in a browser.`;

  return new Response(`${body}\n`, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      Link: `<${SITE_URL}${route.path}>; rel="canonical"`,
    },
  });
}
