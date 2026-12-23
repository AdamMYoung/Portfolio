/** Run with `yarn workspace development test`. */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type Ctx,
  complete,
  getNode,
  HOME,
  KONAMI,
  konamiProgress,
  makeFs,
  newSession,
  promptOf,
  resolvePath,
  run,
  tokenize,
} from "./core.ts";

const ctx: Ctx = {
  programs: [
    { id: "terminal", title: "Terminal", aliases: ["term"] },
    { id: "snake", title: "Neon Snake" },
  ],
  themes: [
    { id: "synthwave", label: "Synthwave", blurb: "default" },
    { id: "amber", label: "Amber", blurb: "amber" },
  ],
  hiddenThemes: ["hotdog"],
  theme: "synthwave",
  now: new Date("2026-12-21T10:00:00Z"),
  secrets: [{ id: "basement", name: "Downstairs", hint: "look down", found: false }],
};
const session = () =>
  newSession(makeFs({ "about.md": "# About\nHello there", "blog/first.md": "# First\nline two" }));

test("tokenize handles quotes and escapes", () => {
  assert.deepEqual(tokenize(`echo "a b" 'c d' e\\ f`), ["echo", "a b", "c d", "e f"]);
  assert.deepEqual(tokenize('echo ""'), ["echo", ""]);
  assert.equal(tokenize('echo "oops'), null);
});

test("resolvePath handles ~, . and ..", () => {
  assert.equal(resolvePath(HOME, "~"), HOME);
  assert.equal(resolvePath(HOME, "blog/../about.md"), `${HOME}/about.md`);
  assert.equal(resolvePath(HOME, "../../.."), "/");
  assert.equal(resolvePath("/etc", "/bin/./sh"), "/bin/sh");
});

test("ls / cd / pwd / cat over the real-content filesystem", () => {
  const s = session();
  assert.match(run("ls", s, ctx).out.join("\n"), /about\.md.*blog\//);
  assert.ok(!run("ls", s, ctx).out.join("").includes(".secret"));
  assert.ok(run("ls -a", s, ctx).out.join("").includes(".secret"));
  assert.deepEqual(run("cd blog", s, ctx).out, []);
  assert.equal(promptOf(s), "guest@ay-os:~/blog$");
  assert.deepEqual(run("cat first.md", s, ctx).out, ["# First", "line two"]);
  assert.equal(run("pwd", s, ctx).out[0], `${HOME}/blog`);
  run("cd -", s, ctx);
  assert.equal(s.cwd, HOME);
  assert.match(run("cd nowhere", s, ctx).out[0] ?? "", /no such file/);
  assert.match(run("cd about.md", s, ctx).out[0] ?? "", /not a directory/);
  assert.match(run("cat blog", s, ctx).out[0] ?? "", /Is a directory/);
});

test("mkdir, touch, echo redirection and rm change the in-memory filesystem", () => {
  const s = session();
  run("mkdir notes", s, ctx);
  run('echo "hi there" > notes/a.txt', s, ctx);
  run("echo again >> notes/a.txt", s, ctx);
  assert.deepEqual(run("cat notes/a.txt", s, ctx).out, ["hi there", "again"]);
  run("touch empty", s, ctx);
  assert.equal(getNode(s.fs, `${HOME}/empty`)?.type, "file");
  assert.match(run("rm notes", s, ctx).out[0] ?? "", /Is a directory/);
  run("rm -r notes", s, ctx);
  assert.equal(getNode(s.fs, `${HOME}/notes`), null);
});

test("open launches programs by id, title, alias and ./name", () => {
  const s = session();
  assert.equal(run("open snake", s, ctx).open, "snake");
  assert.equal(run("open Neon Snake", s, ctx).open, undefined); // needs quotes
  assert.equal(run('open "neon snake"', s, ctx).open, "snake");
  assert.equal(run("open term", s, ctx).open, "terminal");
  assert.equal(run("./terminal", s, ctx).open, "terminal");
  assert.match(run("open nothing", s, ctx).out[0] ?? "", /no such program/);
});

test("theme lists, switches (hidden ones too) and rejects unknown names", () => {
  const s = session();
  assert.match(run("theme", s, ctx).out.join("\n"), /\* synthwave/);
  assert.equal(run("theme amber", s, ctx).theme, "amber");
  assert.equal(run("theme hotdog", s, ctx).theme, "hotdog");
  assert.equal(run("theme nope", s, ctx).theme, undefined);
});

test("history, clear, exit, unknown commands", () => {
  const s = session();
  run("pwd", s, ctx);
  run("whoami", s, ctx);
  assert.deepEqual(
    run("history", s, ctx).out.map((l) => l.trim().split(/\s+/).slice(1).join(" ")),
    ["pwd", "whoami", "history"]
  );
  assert.equal(run("clear", s, ctx).clear, true);
  assert.equal(run("exit", s, ctx).exit, true);
  assert.match(run("frobnicate", s, ctx).out[0] ?? "", /command not found/);
  assert.deepEqual(run("   ", s, ctx).out, []);
  assert.equal(run("toString", s, ctx).out[0]?.includes("not found"), true);
});

test("easter eggs: sudo, rm -rf /, konami, vim", () => {
  const s = session();
  assert.match(run("sudo rm -rf /", s, ctx).out[0] ?? "", /not in the sudoers/);
  assert.equal(run("sudo make me a sandwich", s, ctx).out[0], "Okay.");
  assert.equal(run("rm -rf /", s, ctx).prank, true);
  assert.ok(getNode(s.fs, HOME), "the wipe is a joke: nothing was deleted");
  assert.equal(run("rm -rf / --no-preserve-root", s, ctx).prank, true);
  const k = run("up up down down left right left right b a", s, ctx);
  assert.equal(k.konami, true);
  assert.equal(k.theme, "hotdog");
  assert.match(run("vim", s, ctx).out.join(" "), /trapped/);
});

test("konamiProgress follows the sequence and restarts on a miss", () => {
  let p = 0;
  for (const key of KONAMI) p = konamiProgress(p, key);
  assert.equal(p, KONAMI.length);
  assert.equal(konamiProgress(3, "x"), 0);
  assert.equal(konamiProgress(3, "ArrowUp"), 1);
  assert.equal(konamiProgress(8, "B"), 9);
});

test("tab completion: commands and paths", () => {
  const s = session();
  assert.equal(complete("the", s).line, "theme ");
  assert.equal(complete("cat ab", s).line, "cat about.md ");
  const c = complete("ls b", s);
  assert.equal(c.line, "ls blog/");
  const many = complete("c", s);
  assert.ok(many.options.includes("cat") && many.options.includes("cd"));
  assert.equal(complete("cat .sec", s).line, "cat .secret ");
});

test("the floppy only mounts once the basement is open, and its secret decodes", () => {
  const s = newSession(makeFs());
  assert.match(run("mount /dev/fd0", s, ctx).out.join(), /no medium/);
  const open: Ctx = { ...ctx, secrets: ctx.secrets.map((x) => ({ ...x, found: true })) };
  assert.equal(run("mount /dev/fd0", s, open).mounted, true);
  assert.doesNotMatch(run("cat /mnt/floppy/secret.txt", s, open).out.join(), /clock/);
  assert.match(run("rot13 /mnt/floppy/secret.txt", s, open).out.join(), /clock.*seven times/);
});

test("secrets lists hints without giving the names away; the fork bomb crashes", () => {
  const s = newSession(makeFs());
  const out = run("secrets", s, ctx).out.join("\n");
  assert.match(out, /Found 0 of 1/);
  assert.match(out, /look down/);
  assert.doesNotMatch(out, /Downstairs/);
  assert.equal(run(":(){ :|:& };:", s, ctx).crash, true);
  assert.equal(run("meow", s, ctx).cat, true);
  assert.doesNotMatch(run("help", s, ctx).out.join(), /secrets|mount|meow/);
});
