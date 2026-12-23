/**
 * The terminal's brain: a fake filesystem, a line parser and the commands.
 * Pure TypeScript with no React or DOM, so it is unit-tested directly
 * (core.test.ts) and the window component is just a thin view over it.
 */

export type FsNode =
  | { type: "dir"; children: Record<string, FsNode> }
  | { type: "file"; content: string };

export const HOME = "/home/guest";
export const KONAMI = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];

export type Program = { id: string; title: string; aliases?: string[] };
export type ThemeInfo = { id: string; label: string; blurb: string };

/** What the terminal needs to know about the desktop around it. */
export type Ctx = {
  programs: Program[];
  themes: ThemeInfo[];
  /** Theme ids that work but are not listed. */
  hiddenThemes: string[];
  theme: string;
  now: Date;
  /** The hidden things, for `secrets` and for what `mount` can find. */
  secrets: { id: string; name: string; hint: string; found: boolean }[];
};

export type Session = { cwd: string; prevCwd: string; history: string[]; fs: FsNode };

/** What a command asks the window/desktop to do besides printing. */
export type Result = {
  out: string[];
  clear?: boolean;
  open?: string;
  theme?: string;
  exit?: boolean;
  fullscreen?: boolean;
  poweroff?: boolean;
  /** Power the monitor off and back on (the `rm -rf /` joke). */
  prank?: boolean;
  konami?: boolean;
  /** Calls the desktop's cat. */
  cat?: boolean;
  /** Blue screen. */
  crash?: boolean;
  /** The floppy went in. */
  mounted?: boolean;
};

/* ---- filesystem ---------------------------------------------------- */

const dir = (children: Record<string, FsNode> = {}): FsNode => ({ type: "dir", children });
const file = (content: string): FsNode => ({ type: "file", content });

const MOTD = [
  "AY//OS 1.0 — a perfectly reasonable operating system.",
  "Type `help` for commands. Poke around: the projects and blog are real files.",
];

/** Builds the tree. `real` maps home-relative paths (`blog/hello.md`) to the
 *  site's actual content, so `cat` reads the real thing. */
export function makeFs(real: Record<string, string> = {}): FsNode {
  const root = dir();
  const put = (path: string, node: FsNode) => {
    const parts = path.split("/").filter(Boolean);
    const name = parts.pop() as string;
    let cur = root;
    for (const p of parts) {
      const next = cur.type === "dir" ? cur.children[p] : undefined;
      if (next?.type === "dir") cur = next;
      else {
        const made = dir();
        if (cur.type === "dir") cur.children[p] = made;
        cur = made;
      }
    }
    if (cur.type === "dir") cur.children[name] = node;
  };

  put(
    `${HOME}/README.md`,
    file(
      "# Welcome\n\nThis is a toy shell on a real portfolio.\n\n- ls, cd, cat to explore (about.md, projects/, blog/ are real)\n- `open terminal|paint|calculator|notepad|snake|...` to launch programs\n- `theme list` to repaint the monitor\n- `help` for the rest. There are a few secrets. ls -a is a good start.\n"
    )
  );
  put(
    `${HOME}/.secret`,
    file("You found it. Now try the Konami code: up up down down left right left right b a.\n")
  );
  put(
    `${HOME}/.bash_history`,
    file("sudo make me a sandwich\nrm -rf /\nrm -rf / --no-preserve-root\nuh oh\n")
  );
  put(
    `${HOME}/todo.txt`,
    file(
      "[x] build a CRT monitor out of CSS\n[x] put a computer inside it\n[ ] touch grass\n[ ] answer email\n"
    )
  );
  for (const [path, content] of Object.entries(real)) put(`${HOME}/${path}`, file(content));

  put("/etc/motd", file(`${MOTD.join("\n")}\n`));
  put("/etc/hostname", file("ay-os\n"));
  put(
    "/etc/os-release",
    file('NAME="AY//OS"\nVERSION="1.0 (Synthwave)"\nID=ayos\nPRETTY_NAME="AY//OS 1.0"\n')
  );
  put(
    "/etc/passwd",
    file("root:x:0:0:root:/root:/bin/sh\nguest:x:1000:1000:Guest:/home/guest:/bin/sh\n")
  );
  put("/dev/null", file(""));
  put("/dev/zero", file("\0\0\0\0\0\0\0\0\n"));
  put("/dev/urandom", file("(the entropy pool is on a coffee break)\n"));
  put("/dev/fd0", file("(a drive light, blinking)\n"));
  put("/tmp/.keep", file(""));
  put("/bin/sh", file("#!/bin/sh\n"));
  return root;
}

export const newSession = (fs: FsNode): Session => ({ cwd: HOME, prevCwd: HOME, history: [], fs });

/** Absolute, normalised path for `input` relative to `cwd` (`~`, `.`, `..` handled). */
export function resolvePath(cwd: string, input: string): string {
  let p = input;
  if (p === "~" || p.startsWith("~/")) p = HOME + p.slice(1);
  if (!p.startsWith("/")) p = `${cwd}/${p}`;
  const out: string[] = [];
  for (const part of p.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return `/${out.join("/")}`;
}

export function getNode(fs: FsNode, path: string): FsNode | null {
  let cur: FsNode = fs;
  for (const part of path.split("/").filter(Boolean)) {
    if (cur.type !== "dir") return null;
    const next: FsNode | undefined = cur.children[part];
    if (!next) return null;
    cur = next;
  }
  return cur;
}

/** `/home/guest/blog` → `~/blog`. */
export const prettyPath = (path: string) =>
  path === HOME ? "~" : path.startsWith(`${HOME}/`) ? `~${path.slice(HOME.length)}` : path;

export const promptOf = (s: Session) => `guest@ay-os:${prettyPath(s.cwd)}$`;

/* ---- parsing ------------------------------------------------------- */

/** Splits a line into words: single/double quotes group, backslash escapes. */
export function tokenize(line: string): string[] | null {
  const out: string[] = [];
  let cur = "";
  let has = false;
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i] as string;
    if (quote) {
      if (ch === quote) quote = null;
      else if (ch === "\\" && quote === '"' && i + 1 < line.length) cur += line[++i];
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      has = true;
    } else if (ch === "\\" && i + 1 < line.length) {
      cur += line[++i];
      has = true;
    } else if (/\s/.test(ch)) {
      if (cur || has) out.push(cur);
      cur = "";
      has = false;
    } else cur += ch;
  }
  if (quote) return null; // unterminated quote
  if (cur || has) out.push(cur);
  return out;
}

const expand = (word: string) =>
  word
    .replace(/\$\{?HOME\}?/g, HOME)
    .replace(/\$\{?USER\}?/g, "guest")
    .replace(/\$\{?SHELL\}?/g, "/bin/sh");

/* ---- the commands ---------------------------------------------------- */

type Cmd = { desc: string; usage?: string; run: (args: string[], s: Session, c: Ctx) => Result };

const ok = (...out: string[]): Result => ({ out });
const err = (msg: string): Result => ({ out: [msg] });
const flags = (args: string[]) => ({
  flag: new Set(args.filter((a) => /^-[a-zA-Z]+$/.test(a)).flatMap((a) => [...a.slice(1)])),
  rest: args.filter((a) => !/^-[a-zA-Z]+$/.test(a)),
});

const sizeOf = (n: FsNode): number =>
  n.type === "file"
    ? n.content.length
    : Object.values(n.children).reduce((t, c) => t + sizeOf(c), 4096);

function list(path: string, node: FsNode, all: boolean, long: boolean): string[] {
  if (node.type === "file") return [path.split("/").pop() ?? path];
  const names = Object.keys(node.children)
    .filter((n) => all || !n.startsWith("."))
    .sort((a, b) => a.localeCompare(b));
  if (all) names.unshift(".", "..");
  const label = (n: string) => {
    const child = node.children[n];
    return child?.type === "dir" || n === "." || n === ".." ? `${n}/` : n;
  };
  if (!long) return names.length ? [names.map(label).join("  ")] : [];
  return names.map((n) => {
    const child = node.children[n];
    const isDir = !child || child.type === "dir";
    return `${isDir ? "drwxr-xr-x" : "-rw-r--r--"}  guest  ${String(child ? sizeOf(child) : 4096).padStart(7)}  ${label(n)}`;
  });
}

function treeLines(node: FsNode, prefix = "", depth = 0): string[] {
  if (node.type !== "dir" || depth > 3) return [];
  const names = Object.keys(node.children)
    .filter((n) => !n.startsWith("."))
    .sort((a, b) => a.localeCompare(b));
  return names.flatMap((n, i) => {
    const last = i === names.length - 1;
    const child = node.children[n] as FsNode;
    return [
      `${prefix}${last ? "└── " : "├── "}${n}${child.type === "dir" ? "/" : ""}`,
      ...treeLines(child, prefix + (last ? "    " : "│   "), depth + 1),
    ];
  });
}

export const FORTUNES = [
  "A bug in the hand is worth two in the backlog.",
  "There is no cloud. It's just someone else's computer.",
  "It works on my machine. Ship the machine.",
  "The best code is the code you never had to write.",
  "Have you tried turning it off and on again?",
  "Weeks of coding can save you hours of planning.",
  "Premature optimisation is the root of all evil. Mature optimisation is the root of most weekends.",
  "Today you will be asked whether it's a bug or a feature. It is a feature.",
];

const cowsay = (text: string) => {
  const bar = "-".repeat(text.length + 2);
  return [
    ` ${bar} `,
    `< ${text} >`,
    ` ${bar} `,
    "        \\   ^__^",
    "         \\  (oo)\\_______",
    "            (__)\\       )\\/\\",
    "                ||----w |",
    "                ||     ||",
  ];
};

const findProgram = (name: string, c: Ctx) => {
  const n = name.toLowerCase();
  return c.programs.find(
    (p) => p.id === n || p.title.toLowerCase() === n || p.aliases?.includes(n)
  );
};

const wipe: Result = {
  out: [
    "rm: removing /home …",
    "rm: removing /etc …",
    "rm: removing /bin/sh …",
    "rm: removing the monitor …",
    "",
    "Segmentation fault (core dumped)",
    "…",
    "Just kidding. Everything is a fake filesystem, and I restored it from backup.",
    "(Your screen may blink. That's the backup finishing.)",
  ],
  prank: true,
};

export const rot13 = (text: string) =>
  text.replace(/[a-z]/gi, (ch) => {
    const base = ch <= "Z" ? 65 : 97;
    return String.fromCharCode(((ch.charCodeAt(0) - base + 13) % 26) + base);
  });

/** What was on the disk in the basement (see secrets.ts for the trail). */
const FLOPPY = dir({
  "README.1ST": file(
    "NIGHT DRIVE (C) 1986. Disk 1 of 1.\nThe game's still on this machine. I hid how to start it in secret.txt.\nIt's encrypted, for security. (`rot13` ships with the OS.)\n"
  ),
  "secret.txt": file(
    rot13("The clock by the door still works. Wind it seven times, one press after another.\n")
  ),
});

const trapped = () =>
  ok("You are now trapped in vim.", "(Type :q to escape. Or just :wq, it's fine.)");

const COMMANDS: Record<string, Cmd> = {
  help: {
    desc: "list commands, or explain one",
    usage: "help [command]",
    run: (args) => {
      const name = args[0];
      if (name) {
        const cmd = COMMANDS[name];
        return cmd && !cmd.desc.startsWith("(hidden)")
          ? ok(`${cmd.usage ?? name} — ${cmd.desc}`)
          : err(`help: no help for '${name}'`);
      }
      const width = 11;
      return ok(
        "Commands:",
        ...Object.entries(COMMANDS)
          .filter(([, c]) => !c.desc.startsWith("(hidden)"))
          .map(([n, c]) => `  ${n.padEnd(width)}${c.desc}`),
        "",
        "Tab completes, ↑/↓ walk your history, Ctrl+L clears. Some things are hidden."
      );
    },
  },
  ls: {
    desc: "list files (-a hidden, -l long)",
    usage: "ls [-al] [path…]",
    run: (args, s) => {
      const { flag, rest } = flags(args);
      const targets = rest.length ? rest : ["."];
      const out: string[] = [];
      for (const t of targets) {
        const path = resolvePath(s.cwd, expand(t));
        const node = getNode(s.fs, path);
        if (!node) {
          out.push(`ls: cannot access '${t}': No such file or directory`);
          continue;
        }
        if (targets.length > 1) out.push(`${t}:`);
        out.push(...list(path, node, flag.has("a"), flag.has("l")));
      }
      return { out };
    },
  },
  cd: {
    desc: "change directory",
    usage: "cd [path | -]",
    run: (args, s) => {
      const arg = args[0] ?? "~";
      const path = arg === "-" ? s.prevCwd : resolvePath(s.cwd, expand(arg));
      const node = getNode(s.fs, path);
      if (!node) return err(`cd: no such file or directory: ${arg}`);
      if (node.type !== "dir") return err(`cd: not a directory: ${arg}`);
      s.prevCwd = s.cwd;
      s.cwd = path;
      return ok();
    },
  },
  pwd: { desc: "print the working directory", run: (_a, s) => ok(s.cwd) },
  cat: {
    desc: "print files",
    usage: "cat <file…>",
    run: (args, s) => {
      if (!args.length) return err("cat: missing file operand");
      const out: string[] = [];
      for (const a of args) {
        const node = getNode(s.fs, resolvePath(s.cwd, expand(a)));
        if (!node) out.push(`cat: ${a}: No such file or directory`);
        else if (node.type === "dir") out.push(`cat: ${a}: Is a directory`);
        else out.push(...node.content.replace(/\n$/, "").split("\n"));
      }
      return { out };
    },
  },
  tree: {
    desc: "show the directory tree",
    usage: "tree [path]",
    run: (args, s) => {
      const path = resolvePath(s.cwd, expand(args[0] ?? "."));
      const node = getNode(s.fs, path);
      if (!node) return err(`tree: ${args[0]}: No such file or directory`);
      return ok(prettyPath(path), ...treeLines(node));
    },
  },
  grep: {
    desc: "search files for text (-i ignore case)",
    usage: "grep [-i] <text> <file…>",
    run: (args, s) => {
      const { flag, rest } = flags(args);
      const [needle, ...files] = rest;
      if (!needle || !files.length) return err("usage: grep [-i] <text> <file…>");
      const norm = (t: string) => (flag.has("i") ? t.toLowerCase() : t);
      const out: string[] = [];
      for (const f of files) {
        const node = getNode(s.fs, resolvePath(s.cwd, expand(f)));
        if (node?.type !== "file") {
          out.push(`grep: ${f}: No such file`);
          continue;
        }
        node.content.split("\n").forEach((line, i) => {
          if (norm(line).includes(norm(needle)))
            out.push(`${files.length > 1 ? `${f}:` : ""}${i + 1}: ${line}`);
        });
      }
      return { out };
    },
  },
  echo: {
    desc: "print text (supports > and >> to a file)",
    usage: "echo <text…>",
    run: (args) => ok(args.map(expand).join(" ")),
  },
  mkdir: {
    desc: "make a directory",
    usage: "mkdir <name…>",
    run: (args, s) => {
      const out: string[] = [];
      for (const a of args) {
        const path = resolvePath(s.cwd, expand(a));
        const parent = getNode(s.fs, path.slice(0, path.lastIndexOf("/")) || "/");
        const name = path.split("/").pop() as string;
        if (parent?.type !== "dir")
          out.push(`mkdir: cannot create '${a}': No such file or directory`);
        else if (parent.children[name]) out.push(`mkdir: cannot create '${a}': File exists`);
        else parent.children[name] = dir();
      }
      return { out };
    },
  },
  touch: {
    desc: "create an empty file",
    usage: "touch <name…>",
    run: (args, s) => {
      for (const a of args) writeFile(s, a, "", false);
      return ok();
    },
  },
  rm: {
    desc: "remove files (-r for directories). Careful.",
    usage: "rm [-rf] <path…>",
    run: (args, s) => {
      const { flag, rest } = flags(args);
      if (
        flag.has("r") &&
        flag.has("f") &&
        rest.some((r) => ["/", "/*", "~", "~/*", "*"].includes(r))
      )
        return wipe;
      if (!rest.length) return err("rm: missing operand");
      const out: string[] = [];
      for (const a of rest) {
        const path = resolvePath(s.cwd, expand(a));
        const node = getNode(s.fs, path);
        const parent = getNode(s.fs, path.slice(0, path.lastIndexOf("/")) || "/");
        if (!node || path === "/" || !parent || parent.type !== "dir")
          out.push(`rm: cannot remove '${a}': No such file or directory`);
        else if (node.type === "dir" && !flag.has("r"))
          out.push(`rm: cannot remove '${a}': Is a directory`);
        else delete parent.children[path.split("/").pop() as string];
      }
      return { out };
    },
  },
  clear: { desc: "clear the screen", run: () => ({ out: [], clear: true }) },
  history: {
    desc: "show what you've typed",
    run: (_a, s) => ok(...s.history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`)),
  },
  date: { desc: "the date and time", run: (_a, _s, c) => ok(c.now.toString()) },
  whoami: { desc: "who are you?", run: () => ok("guest") },
  id: {
    desc: "who are you, officially?",
    run: () => ok("uid=1000(guest) gid=1000(guest) groups=1000(guest),42(visitors)"),
  },
  hostname: { desc: "this machine's name", run: () => ok("ay-os") },
  uname: {
    desc: "system information (-a for all)",
    run: (args) =>
      ok(
        args.includes("-a")
          ? "AY//OS 1.0 ay-os 6.9.0-crt #1 SMP PREEMPT synthwave x86_64 CRT/GNU"
          : "AY//OS"
      ),
  },
  uptime: {
    desc: "how long this tab has been up",
    run: (_a, _s, c) =>
      ok(
        ` ${c.now.toTimeString().slice(0, 8)} up ${Math.max(1, Math.round((c.now.getTime() % 3_600_000) / 60_000))} min, 1 user, load average: 0.00, 0.01, 0.05`
      ),
  },
  neofetch: {
    desc: "system summary, with art",
    run: (_a, s, c) =>
      ok(
        "      ___________      guest@ay-os",
        "     /           \\     -----------",
        "    |  .-------.  |    OS: AY//OS 1.0 (Synthwave)",
        "    |  | > _   |  |    Host: Cathode Ray Tube, 4:3",
        "    |  '-------'  |    Shell: ay-sh",
        `    |_____________|    Theme: ${c.theme}`,
        `     /___________\\     Cwd: ${prettyPath(s.cwd)}`,
        "    (_____________)    Uptime: since you opened the tab"
      ),
  },
  open: {
    desc: "launch a program",
    usage: "open <program>   (open --list)",
    run: (args, _s, c) => {
      const name = args[0];
      if (!name || name === "--list" || name === "-l") {
        return ok("Programs:", ...c.programs.map((p) => `  ${p.id.padEnd(12)}${p.title}`));
      }
      const p = findProgram(name, c);
      return p
        ? { out: [`Opening ${p.title}…`], open: p.id }
        : err(`open: no such program: ${name} (try: open --list)`);
    },
  },
  theme: {
    desc: "list or switch colour themes",
    usage: "theme [list | <name> | random]",
    run: (args, _s, c) => {
      const name = args[0];
      if (!name || name === "list") {
        return ok(
          "Themes:",
          ...c.themes.map((t) => `  ${t.id === c.theme ? "*" : " "} ${t.id.padEnd(10)}${t.blurb}`),
          "",
          "theme <name> to switch."
        );
      }
      if (name === "random") {
        const pick = c.themes[c.now.getTime() % c.themes.length];
        return pick ? { out: [`Theme: ${pick.id}`], theme: pick.id } : err("theme: none available");
      }
      const known = [...c.themes.map((t) => t.id), ...c.hiddenThemes];
      return known.includes(name)
        ? { out: [`Theme: ${name}`], theme: name }
        : err(`theme: unknown theme '${name}' (try: theme list)`);
    },
  },
  fullscreen: {
    desc: "switch between full screen and monitor view",
    run: () => ({ out: ["Switching view. Esc also goes back to the monitor."], fullscreen: true }),
  },
  fortune: {
    desc: "a word of dubious wisdom",
    run: (_a, _s, c) => ok(FORTUNES[c.now.getTime() % FORTUNES.length] as string),
  },
  cowsay: {
    desc: "a cow, saying things",
    usage: "cowsay <text>",
    run: (args) => ok(...cowsay(args.join(" ") || "moo")),
  },
  exit: { desc: "close this terminal", run: () => ({ out: ["logout"], exit: true }) },
  poweroff: {
    desc: "switch the monitor off (the power button wakes it)",
    run: () => ({ out: ["Powering down…"], poweroff: true }),
  },

  /* ---- hidden ---- */
  sudo: {
    desc: "(hidden) do it as root",
    run: (args) => {
      const rest = args.join(" ");
      if (/make me a sandwich/.test(rest)) return ok("Okay.", "", "   🥪");
      if (!rest) return err("usage: sudo <command>");
      return ok("guest is not in the sudoers file. This incident will be reported.");
    },
  },
  make: {
    desc: "(hidden) build things",
    run: (args) =>
      ok(
        args.join(" ") === "me a sandwich"
          ? "What? Make it yourself."
          : "make: *** No targets. Stop."
      ),
  },
  vim: { desc: "(hidden) the editor you can't leave", run: trapped },
  vi: { desc: "(hidden) see vim", run: trapped },
  emacs: {
    desc: "(hidden) an operating system",
    run: () => ok("emacs: this machine has only 640K. Try `open notepad`."),
  },
  nano: {
    desc: "(hidden) a kinder editor",
    run: () => ({ out: ["Opening the Text Editor instead."], open: "notepad" }),
  },
  ":q": { desc: "(hidden) escape vim", run: () => ok("…fine. You're out.") },
  ":wq": {
    desc: "(hidden) escape vim, politely",
    run: () => ok("…fine. You're out. Nothing was saved because nothing was open."),
  },
  ":q!": { desc: "(hidden) escape vim, loudly", run: () => ok("…fine. You're out.") },
  xyzzy: { desc: "(hidden) a magic word", run: () => ok("Nothing happens.") },
  plugh: { desc: "(hidden) another magic word", run: () => ok("A hollow voice says “Fool.”") },
  hello: { desc: "(hidden) say hi", run: () => ok("Hello, world. (Always the first program.)") },
  ping: {
    desc: "(hidden) knock knock",
    run: (args) =>
      ok(
        `PING ${args[0] ?? "localhost"}: 56 data bytes`,
        "64 bytes: icmp_seq=0 ttl=64 time=0.042 ms",
        "64 bytes: icmp_seq=1 ttl=64 time=0.039 ms",
        "It's a toy. Nothing left the browser."
      ),
  },
  curl: {
    desc: "(hidden) fetch something",
    run: () => err("curl: (7) Failed to connect: this is a fake shell in a real browser."),
  },
  ssh: {
    desc: "(hidden) go elsewhere",
    run: () => err("ssh: you're already in. This is the whole machine."),
  },
  git: {
    desc: "(hidden) version control",
    run: (args) =>
      args[0] === "log"
        ? ok(
            "commit c0ffee1  (HEAD -> main)",
            "    make the monitor bigger",
            "commit 8badf00d",
            "    add a terminal, regret nothing"
          )
        : ok("On branch main", "nothing to commit, working tree clean (the working tree is a lie)"),
  },
  matrix: {
    desc: "(hidden) follow the white rabbit",
    run: () => ({ out: ["Wake up, Neo…"], open: "matrix" }),
  },
  hack: { desc: "(hidden) i'm in", run: () => ({ out: ["I'm in."], open: "hacker" }) },
  konami: {
    desc: "(hidden) ↑↑↓↓←→←→BA",
    run: () => ({
      out: ["+30 lives. A secret theme unlocked: hotdog."],
      konami: true,
      theme: "hotdog",
    }),
  },
  mount: {
    desc: "(hidden) put a disk in",
    run: (args, s, c) => {
      if (args[0] !== "/dev/fd0") return err("usage: mount <device>");
      if (!c.secrets.some((x) => x.id === "basement" && x.found))
        return err("mount: /dev/fd0: no medium found. The drive is empty. Whose disk is it?");
      if (s.fs.type === "dir") s.fs.children.mnt = dir({ floppy: FLOPPY });
      return {
        out: ["*clunk* *whirr* *grind*", "/dev/fd0 mounted on /mnt/floppy (2 files, 1.4 MB)"],
        mounted: true,
      };
    },
  },
  rot13: {
    desc: "(hidden) military-grade encryption, twice for safety",
    run: (args, s) => {
      if (!args.length) return err("usage: rot13 <file | text…>");
      const node = getNode(s.fs, resolvePath(s.cwd, args[0] as string));
      const text = node?.type === "file" ? node.content : args.join(" ");
      return ok(...rot13(text).trimEnd().split("\n"));
    },
  },
  meow: { desc: "(hidden) here, puss", run: () => ({ out: ["…a bell jingles."], cat: true }) },
  secrets: {
    desc: "(hidden) what's hidden",
    run: (_a, _s, c) =>
      ok(
        `Found ${c.secrets.filter((x) => x.found).length} of ${c.secrets.length}.`,
        ...c.secrets.map((x) => `  ${x.found ? "[x]" : "[ ]"} ${x.found ? x.name : x.hint}`)
      ),
  },
  "42": {
    desc: "(hidden) the answer",
    run: () => ok("The answer to life, the universe and everything. Now, what was the question?"),
  },
};

/** Writes `content` to a (possibly new) file; returns an error message or null. */
function writeFile(s: Session, target: string, content: string, append: boolean): string | null {
  const path = resolvePath(s.cwd, expand(target));
  const parent = getNode(s.fs, path.slice(0, path.lastIndexOf("/")) || "/");
  const name = path.split("/").pop() as string;
  if (parent?.type !== "dir" || !name) return `${target}: No such file or directory`;
  const existing = parent.children[name];
  if (existing?.type === "dir") return `${target}: Is a directory`;
  parent.children[name] = file((append && existing ? existing.content : "") + content);
  return null;
}

/** Is `name` something the terminal knows (a command or a program)? Used to keep
 *  free-typed text out of analytics. */
export const isKnownCommand = (name: string, c: Ctx) =>
  Object.hasOwn(COMMANDS, name) || !!findProgram(name, c);

export const COMMAND_NAMES = Object.entries(COMMANDS)
  .filter(([, c]) => !c.desc.startsWith("(hidden)"))
  .map(([n]) => n);

const KONAMI_WORDS = "up up down down left right left right b a";

/** Runs one line. Mutates the session (cwd, history, files); returns what to show and do. */
export function run(line: string, s: Session, c: Ctx): Result {
  const text = line.trim();
  if (!text) return ok();
  s.history.push(text);

  if (text.toLowerCase().replace(/[,\s]+/g, " ") === KONAMI_WORDS)
    return COMMANDS.konami?.run([], s, c) ?? ok();
  if (/^rm\s+-rf?\s+\/\s+--no-preserve-root$/.test(text)) return wipe;

  // The fork bomb, whatever the spacing.
  if (text.replace(/\s/g, "") === ":(){:|:&};:")
    return { out: ["ay-sh: fork: fork: fork: fork: for"], crash: true };

  const words = tokenize(text);
  if (!words) return err("ay-sh: unterminated quote");
  const name = words[0] as string;

  // `echo hi > file` / `>> file`: the only redirection we do.
  const redirect = words.findIndex((w) => w === ">" || w === ">>");
  if (redirect > 0 && name === "echo") {
    const target = words[redirect + 1];
    if (!target) return err("ay-sh: syntax error near unexpected token `newline'");
    const body = words.slice(1, redirect).map(expand).join(" ");
    const e = writeFile(s, target, `${body}\n`, words[redirect] === ">>");
    return e ? err(`ay-sh: ${e}`) : ok();
  }

  if (name.startsWith("./")) {
    const p = findProgram(name.slice(2), c);
    if (p) return { out: [`Opening ${p.title}…`], open: p.id };
  }
  const cmd = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
  if (!cmd) {
    const p = findProgram(name, c);
    if (p) return { out: [`Opening ${p.title}…`], open: p.id };
    return err(`ay-sh: command not found: ${name}. Try \`help\`.`);
  }
  return cmd.run(words.slice(1), s, c);
}

/* ---- completion ---------------------------------------------------- */

/** Tab completion for the last word: command names first, then paths. */
export function complete(line: string, s: Session): { line: string; options: string[] } {
  const m = /(\S*)$/.exec(line);
  const word = m?.[1] ?? "";
  const head = line.slice(0, line.length - word.length);
  const isCommand = head.trim() === "";

  let options: string[];
  if (isCommand) options = COMMAND_NAMES.filter((n) => n.startsWith(word));
  else {
    const slash = word.lastIndexOf("/");
    const dirPart = slash >= 0 ? word.slice(0, slash + 1) : "";
    const base = word.slice(slash + 1);
    const node = getNode(s.fs, resolvePath(s.cwd, dirPart || "."));
    options =
      node?.type === "dir"
        ? Object.entries(node.children)
            .filter(([n]) => n.startsWith(base) && (base.startsWith(".") || !n.startsWith(".")))
            .map(([n, child]) => `${dirPart}${n}${child.type === "dir" ? "/" : ""}`)
            .sort()
        : [];
  }
  if (!options.length) return { line, options };
  // Longest common prefix.
  let prefix = options[0] as string;
  for (const o of options) while (!o.startsWith(prefix)) prefix = prefix.slice(0, -1);
  const done = options.length === 1 && !prefix.endsWith("/") ? `${prefix} ` : prefix;
  return { line: head + done, options: options.length > 1 ? options : [] };
}

/** Feeds one key into the Konami detector; returns the new progress (10 = done). */
export function konamiProgress(progress: number, key: string): number {
  const k = key.length === 1 ? key.toLowerCase() : key;
  if (k === KONAMI[progress]) return progress + 1;
  return k === KONAMI[0] ? 1 : 0;
}
