import { ART, PAL } from "./art.ts";
import { type Cartridge, clamp } from "./cartridge.ts";
import { H, W } from "./painter.ts";

const HORIZON = 58;
const LANES = [-0.62, 0, 0.62];
type Car = { lane: number; z: number; colour: string; passed: boolean };

/** Hidden: it's only on the shelf for whoever wound the clock (see secrets). */
export const nightDrive: Cartridge = {
  id: "night-drive",
  title: "Night Drive",
  blurb: "It was in the basement the whole time.",
  controls: "Left and right to steer · Space for the nitro · P to pause",
  howTo: ["steer. overtake. don't crash", "space: nitro, if you dare", "there is no finish line"],
  touch: "slider",
  fire: "Nitro",
  unit: "km",
  rgb: "255, 46, 151",
  start(cab) {
    let x = 0; // -1..1 across the road
    let far = 0;
    let speed = 0.45;
    let nitro = 0;
    let fuel = 3;
    let wait = 1.2;
    let passed = 0;
    let shield = 0;
    let lives = 3;
    let cars: Car[] = [];

    /** Where the road's middle is at depth `d` (0 horizon, 1 at the bonnet). */
    const half = (d: number) => 4 + d * 74;
    const middle = (d: number) => {
      const bend = Math.sin(far * 0.55) * 34 + Math.sin(far * 0.21) * 22;
      return W / 2 + bend * (1 - d) ** 2 - x * half(d);
    };

    return {
      tick(dt, input) {
        if (input.fire && fuel > 0 && nitro <= 0) {
          fuel--;
          nitro = 1.6;
          cab.sfx("big");
        }
        nitro = Math.max(0, nitro - dt);
        shield = Math.max(0, shield - dt);
        speed = Math.min(1.25, speed + dt * 0.014);
        const v = speed * (nitro > 0 ? 1.7 : 1);
        far += v * dt * 2;
        const drift = Math.cos(far * 0.55) * 0.22 * v;
        x = clamp(x + (input.x * 1.7 - drift) * dt, -1.15, 1.15);
        wait -= dt * v;
        if (wait <= 0) {
          const lane = Math.min(2, Math.floor(cab.random() * 3));
          cars.push({
            lane: LANES[lane] ?? 0,
            z: 0,
            colour: ["#4aa8ff", "#5eea8d", "#ffce54"][lane] ?? "#4aa8ff",
            passed: false,
          });
          wait = 0.5 + cab.random() * 0.55;
        }
        for (const c of cars) {
          c.z += v * dt * (0.22 + c.z * 0.75);
          if (c.z > 0.86 && !c.passed) {
            c.passed = true;
            if (Math.abs(c.lane - x) < 0.42 && shield === 0) {
              lives--;
              shield = 1.6;
              speed = Math.max(0.4, speed * 0.6);
              cab.sfx("bad");
              if (lives <= 0) {
                cab.over(Math.floor(far), `${passed} overtaken before dawn`);
                return;
              }
              cab.say(`Bump. ${lives} left`);
            } else {
              passed++;
              cab.sfx("move");
              if (passed % 10 === 0) cab.say(`${passed} overtaken`);
            }
          }
        }
        cars = cars.filter((c) => c.z < 1.25);
      },
      draw(p) {
        ["#0b0420", "#1d1046", "#3a1866", "#6b2080", "#b02a8a"].forEach((c, i) => {
          p.rect(0, 9 + i * 10, W, 10, c);
        });
        for (let i = 0; i < 24; i++) p.rect((i * 47) % W, 11 + ((i * 19) % 24), 1, 1, "#c8fff4");
        const sx = W / 2 - x * 6;
        for (let r = -20; r <= 0; r++) {
          const w = Math.round(Math.sqrt(400 - r * r));
          if (r < -12 || r % 4 !== 0)
            p.rect(sx - w, HORIZON + r, w * 2, 1, r < -9 ? "#ffce54" : "#ff6ac1");
        }
        p.rect(0, HORIZON, W, H - HORIZON, "#0b0420");
        for (let y = HORIZON; y < H; y++) {
          const d = (y - HORIZON) / (H - HORIZON);
          const depth = 1 / (d + 0.06);
          const stripe = Math.floor(depth * 1.6 + far * 5) % 2 === 0;
          const m = middle(d);
          const w = half(d);
          if (Math.floor(depth * 2.4 + far * 5) !== Math.floor((1 / (d + 0.072)) * 2.4 + far * 5))
            p.rect(0, y, W, 1, "#3a1866");
          p.rect(m - w, y, w * 2, 1, stripe ? "#1d1838" : "#19142f");
          const kerb = 1 + d * 4;
          p.rect(m - w, y, kerb, 1, stripe ? "#ff2e97" : "#fff6e4");
          p.rect(m + w - kerb, y, kerb, 1, stripe ? "#ff2e97" : "#fff6e4");
          if (stripe)
            for (const s of [-0.31, 0.31]) p.rect(m + s * w - d, y, 1 + d * 2, 1, "#2de2e6");
        }
        for (const c of cars) {
          const d = clamp(c.z, 0, 1.2);
          const y = HORIZON + d * (H - HORIZON);
          const w = 3 + d * 24;
          const cx = middle(d) + c.lane * half(d);
          p.rect(cx - w / 2, y - w * 0.5, w, w * 0.4, c.colour);
          p.rect(cx - w * 0.32, y - w * 0.78, w * 0.64, w * 0.3, "#1a1026");
          p.rect(cx - w / 2, y - w * 0.36, w * 0.2, w * 0.12, "#ff5470");
          p.rect(cx + w * 0.3, y - w * 0.36, w * 0.2, w * 0.12, "#ff5470");
          p.rect(cx - w * 0.42, y - w * 0.1, w * 0.2, w * 0.12, "#1a1026");
          p.rect(cx + w * 0.22, y - w * 0.1, w * 0.2, w * 0.12, "#1a1026");
        }
        if (shield === 0 || Math.floor(shield * 5) % 2) {
          const px = W / 2 - 12;
          ART.car.forEach((row, j) => {
            [...row].forEach((ch, i) => {
              const c = PAL[ch];
              if (c) p.rect(px + i * 2, H - 28 + j * 2, 2, 2, c);
            });
          });
          if (nitro > 0) for (const dx of [4, 17]) p.rect(px + dx, H - 4, 3, 4, "#2de2e6");
        }
        p.rect(0, 0, W, 9, "#0b0420");
        p.text(`${Math.floor(far)}km`, 3, 2, "#2de2e6");
        p.text(">".repeat(fuel), W / 2, 2, "#ffce54", "center");
        p.text("♥".repeat(Math.max(0, lives)), W - 3, 2, "#ff2e97", "right");
      },
    };
  },
};
