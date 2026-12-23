/** The site's own pages, projects and posts as Markdown (terminal-fs.json).
 *  Fetched once, by whichever of the terminal and the browser opens first. */
let files: Promise<Record<string, string>> | null = null;

export function loadFiles(): Promise<Record<string, string>> {
  files ??= fetch("/terminal-fs.json")
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : {}))
    .catch(() => ({}));
  return files;
}
