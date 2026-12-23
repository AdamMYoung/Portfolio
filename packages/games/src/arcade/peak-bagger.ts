import { ART, PAL } from "./art.ts";
import { type Cartridge, clamp, pick } from "./cartridge.ts";
import { H, W } from "./painter.ts";

/** Real summits, in metres. One pixel climbed is one metre. */
export const PEAKS = [
  { name: "Mam Tor", m: 517 },
  { name: "Kinder Scout", m: 636 },
  { name: "Pen y Fan", m: 886 },
  { name: "Helvellyn", m: 950 },
  { name: "Scafell Pike", m: 978 },
  { name: "Yr Wyddfa", m: 1085 },
  { name: "Ben Macdui", m: 1309 },
  { name: "Ben Nevis", m: 1345 },
  { name: "Mont Blanc", m: 4806 },
  { name: "Everest", m: 8849 },
] as const;

const GRAVITY = 330;
const JUMP = 158;
const BOOST = 330;
const SKY = [
  { m: 0, sky: "#2b4fb8", far: "#1f8a5b", ledge: "#5eea8d", under: "#1f8a5b" },
  { m: 450, sky: "#23307a", far: "#565c80", ledge: "#8d93b0", under: "#565c80" },
  { m: 900, sky: "#1d1046", far: "#8d93b0", ledge: "#fff6e4", under: "#8d93b0" },
  { m: 1400, sky: "#0b0420", far: "#2b4fb8", ledge: "#c8fff4", under: "#4aa8ff" },
] as const;

type Ledge = { x: number; y: number; w: number; kind: "rock" | "crumbly" | "drift"; vx: number };

export const peakBagger: Cartridge = {
  id: "peak-bagger",
  title: "Peak Bagger",
  project: "trailwise",
  blurb: "Bounce up the fells, bag real summits, eat mint cake.",
  controls: "Left and right to steer · Space eats a mint cake for a boost · P to pause",
  howTo: ["steer left and right", "pink ledges crumble", "space: eat mint cake, go up"],
  touch: "slider",
  fire: "Boost",
  unit: "m",
  rgb: "94, 234, 141",
  start(cab) {
    let x = W / 2;
    let y = 6;
    let vy = JUMP;
    let left = false;
    let camera = 0;
    let best = 0;
    let bagged = 0;
    let cakes = 1;
    let banner = 0;
    let topLedge = 0;
    let lastX = W / 2;
    let ledges: Ledge[] = [{ x: 0, y: 0, w: W, kind: "rock", vx: 0 }];
    let mints: { x: number; y: number }[] = [];

    const grow = () => {
      while (topLedge < camera + H + 40) {
        // Ledges thin out and spread as it gets higher, never past a jump's reach.
        const hard = clamp(topLedge / 1400, 0, 1);
        topLedge += 14 + cab.random() * (8 + hard * 8);
        const w = 30 - hard * 11;
        const roll = cab.random();
        const kind =
          roll < 0.12 + hard * 0.1 ? "crumbly" : roll < 0.3 + hard * 0.2 ? "drift" : "rock";
        // Within a jump's sideways reach of the last one, round the edges included.
        const mid = lastX + (cab.random() - 0.5) * 100;
        const at = clamp(((mid + W) % W) - w / 2, 0, W - w);
        lastX = at + w / 2;
        ledges.push({
          x: at,
          y: topLedge,
          w,
          kind,
          vx: kind === "drift" ? pick([-26, 26], cab.random) : 0,
        });
        // A crumbly ledge always has a sound one beside it.
        if (kind === "crumbly")
          ledges.push({ x: (at + W / 2) % (W - w), y: topLedge + 4, w, kind: "rock", vx: 0 });
        if (cab.random() < 0.07) mints.push({ x: at + w / 2 - 3, y: topLedge + 10 });
      }
    };
    grow();

    return {
      tick(dt, input) {
        x += input.x * 92 * dt;
        if (input.x) left = input.x < 0;
        if (x < -4) x = W + 3;
        if (x > W + 4) x = -3;
        if (input.fire && cakes > 0) {
          cakes--;
          vy = BOOST;
          cab.sfx("big");
        }
        const was = y;
        vy -= GRAVITY * dt;
        y += vy * dt;
        for (const l of ledges) {
          l.x += l.vx * dt;
          if (l.x < 0 || l.x + l.w > W) l.vx = l.x < 0 ? Math.abs(l.vx) : -Math.abs(l.vx);
        }
        if (vy < 0) {
          const on = ledges.find((l) => was >= l.y && y <= l.y && x > l.x - 3 && x < l.x + l.w + 3);
          if (on) {
            y = on.y;
            vy = JUMP;
            cab.sfx("jump");
            if (on.kind === "crumbly") ledges = ledges.filter((l) => l !== on);
          }
        }
        const had = mints.length;
        mints = mints.filter((m) => Math.abs(m.x + 3 - x) > 8 || Math.abs(m.y - y - 4) > 9);
        if (mints.length < had) {
          cakes = Math.min(3, cakes + 1);
          cab.sfx("good");
        }
        best = Math.max(best, y);
        camera = Math.max(camera, y - 74);
        banner = Math.max(0, banner - dt);
        const next = PEAKS[bagged];
        if (next && best >= next.m) {
          bagged++;
          banner = 2.4;
          cab.sfx("big");
          cab.say(`Bagged ${next.name}, ${next.m} metres`);
        }
        ledges = ledges.filter((l) => l.y > camera - 10);
        mints = mints.filter((m) => m.y > camera - 10);
        grow();
        if (y < camera - 14) {
          const last = PEAKS[bagged - 1];
          cab.over(Math.floor(best), last ? `Highest summit: ${last.name}` : "No summits yet");
        }
      },
      draw(p) {
        const band = SKY.filter((b) => camera + 60 >= b.m).at(-1) ?? SKY[0];
        p.rect(0, 0, W, H, band.sky);
        // Two lines of hills, drifting down slower than you climb.
        for (let i = 0; i < 9; i++) {
          const h = 26 + ((i * 37) % 23);
          const base = H - 8 + ((camera * 0.12) % 60);
          for (let j = 0; j < h; j += 3) p.rect(i * 20 - 10 + j / 2, base - j, 34 - j, 3, band.far);
        }
        for (let i = 0; i < 14; i++)
          if (camera > 700) p.rect((i * 53) % W, (i * 31 + camera * 0.2) % H, 1, 1, "#fff6e4");
        const sy = (wy: number) => H - 12 - (wy - camera);
        for (const pk of PEAKS) {
          const at = sy(pk.m);
          if (at < -8 || at > H) continue;
          for (let i = 0; i < W; i += 6) p.rect(i, at, 3, 1, "#ffce54");
          p.text(`${pk.name} ${pk.m}m`, W - 3, at - 7, "#ffce54", "right");
        }
        for (const l of ledges) {
          const crumbly = l.kind === "crumbly";
          p.rect(l.x, sy(l.y), l.w, 2, crumbly ? "#ff8fd0" : band.ledge);
          p.rect(l.x + 1, sy(l.y) + 2, l.w - 2, 2, crumbly ? "#a3274e" : band.under);
        }
        for (const m of mints) p.sprite(ART.mint, m.x, sy(m.y), PAL);
        p.sprite(ART.hiker, x - 4, sy(y) - 10, PAL, left);
        p.rect(0, 0, W, 9, "#0b0420");
        p.text(`${Math.floor(best)}m`, 3, 2, "#5eea8d");
        for (let i = 0; i < cakes; i++) p.sprite(ART.mint, W - 9 - i * 8, 3, PAL);
        const last = PEAKS[bagged - 1];
        if (banner > 0 && last) {
          p.rect(0, 40, W, 17, "#0b0420");
          p.text("summit bagged", W / 2, 43, "#ffce54", "center");
          p.text(last.name, W / 2, 50, "#fff6e4", "center");
        }
      },
    };
  },
};
