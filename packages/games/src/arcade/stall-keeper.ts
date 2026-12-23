import { ART, PAL } from "./art.ts";
import { type Cartridge, clamp, pick } from "./cartridge.ts";
import { H, type Sprite, W } from "./painter.ts";

const HANDMADE: Sprite[] = [ART.pot, ART.yarn, ART.candle, ART.mug];
const FACTORY: Sprite[] = [ART.barcode, ART.robot];
const FLOOR = H - 14;
const LIVES = 3;

type Item = { x: number; y: number; art: Sprite; handmade: boolean; sway: number };

export const stallKeeper: Cartridge = {
  id: "stall-keeper",
  title: "Stall Keeper",
  project: "byhand",
  blurb: "Catch what's handmade. Let the factory stuff hit the floor.",
  controls: "Left and right to move the basket · Space to dash · P to pause",
  howTo: ["catch pots, yarn, candles, mugs", "dodge barcodes and robots", "streaks are worth more"],
  touch: "slider",
  fire: "Dash",
  rgb: "255, 178, 87",
  start(cab) {
    let x = W / 2;
    let items: Item[] = [];
    let wait = 0.4;
    let time = 0;
    let score = 0;
    let streak = 0;
    let lives = LIVES;
    let hurry = 0;
    let note = { text: "", colour: "#fff6e4", x: 0, y: 0, t: 0 };

    const slip = (why: string, at: Item) => {
      lives--;
      streak = 0;
      note = { text: why, colour: "#ff5470", x: at.x, y: FLOOR - 16, t: 0.9 };
      cab.sfx("bad");
      if (lives <= 0) cab.over(score, "The stall is closed for today");
      else cab.say(`${why}. ${lives} ${lives === 1 ? "chance" : "chances"} left`);
    };

    return {
      tick(dt, input) {
        time += dt;
        hurry = input.fire ? 0.35 : Math.max(0, hurry - dt);
        x = clamp(x + input.x * (hurry > 0 ? 190 : 118) * dt, 9, W - 9);
        note.t = Math.max(0, note.t - dt);
        wait -= dt;
        if (wait <= 0) {
          const handmade = cab.random() < 0.66;
          items.push({
            // Close enough to the last one to be reachable.
            x: clamp(x + (cab.random() - 0.5) * 150, 10, W - 10),
            y: 4,
            art: pick(handmade ? HANDMADE : FACTORY, cab.random),
            handmade,
            sway: cab.random() * 6,
          });
          wait = Math.max(0.52, 1.25 - time * 0.011);
        }
        const speed = Math.min(98, 40 + time * 0.9);
        const landed: Item[] = [];
        for (const i of items) {
          i.y += speed * dt;
          if (i.y >= FLOOR) landed.push(i);
        }
        items = items.filter((i) => i.y < FLOOR);
        for (const i of landed) {
          if (lives <= 0) break;
          const caught = Math.abs(i.x - x) < 12;
          if (caught && i.handmade) {
            streak++;
            const worth = 10 * Math.min(5, 1 + Math.floor(streak / 4));
            score += worth;
            note = { text: `+${worth}`, colour: "#ffce54", x: i.x, y: FLOOR - 16, t: 0.6 };
            cab.sfx(streak % 4 === 0 ? "big" : "good");
            if (streak % 4 === 0) cab.say(`Streak of ${streak}. Score ${score}`);
          } else if (caught) slip("factory made", i);
          else if (i.handmade) slip("dropped one", i);
        }
      },
      draw(p) {
        p.rect(0, 0, W, H, "#2a1420");
        for (let i = 0; i < 10; i++) p.rect(i * 16, 9, 16, 9, i % 2 ? "#ff9a4d" : "#fff6e4");
        for (let i = 0; i < 10; i++) p.rect(i * 16 + 2, 18, 12, 2, i % 2 ? "#ff9a4d" : "#fff6e4");
        for (let i = 0; i < 6; i++) p.rect(i * 30 - 6, 40 + ((i * 17) % 50), 20, 1, "#40202c");
        p.rect(0, FLOOR + 6, W, 8, "#5a3626");
        p.rect(0, FLOOR + 6, W, 1, "#8a5a3c");
        for (const i of items) {
          const wob = Math.round(Math.sin(i.y / 9 + i.sway));
          p.sprite(i.art, i.x - (i.art[0]?.length ?? 10) / 2 + wob, i.y - 8, PAL);
        }
        p.sprite(ART.basket, x - 7, FLOOR, PAL);
        if (note.t > 0) p.text(note.text, clamp(note.x, 28, W - 28), note.y, note.colour, "center");
        p.rect(0, 0, W, 9, "#0b0420");
        p.text(String(score), 3, 2, "#ffce54");
        if (streak >= 4)
          p.text(`x${Math.min(5, 1 + Math.floor(streak / 4))}`, W / 2, 2, "#ff8fd0", "center");
        p.text("♥".repeat(Math.max(0, lives)), W - 3, 2, "#ff5470", "right");
      },
    };
  },
};
