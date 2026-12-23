/** The arcade's drawing surface: 160×144 pixels, a dozen colours a cartridge and
 *  a 3×5 font. Pure except for `canvasPainter`, so cartridges can be stepped and
 *  drawn in tests with a stub. */

export const W = 160;
export const H = 144;

/** Rows of characters; each one looks up a colour in a palette. `.` is clear. */
export type Sprite = readonly string[];
export type Palette = Readonly<Record<string, string>>;

export type Painter = {
  rect: (x: number, y: number, w: number, h: number, colour: string) => void;
  sprite: (s: Sprite, x: number, y: number, pal: Palette, flip?: boolean) => void;
  /** `x` is the left edge, the middle or the right edge, by `align`. */
  text: (
    t: string,
    x: number,
    y: number,
    colour: string,
    align?: "left" | "center" | "right",
    scale?: number
  ) => void;
};

/** Five rows a glyph, each an octal digit: three pixels, most significant left. */
const FONT: Record<string, string> = {
  A: "25755",
  B: "65656",
  C: "34443",
  D: "65556",
  E: "74647",
  F: "74644",
  G: "34553",
  H: "55755",
  I: "72227",
  J: "11152",
  K: "55655",
  L: "44447",
  M: "57755",
  N: "65555",
  O: "75557",
  P: "65644",
  Q: "75573",
  R: "65655",
  S: "34216",
  T: "72222",
  U: "55557",
  V: "55552",
  W: "55775",
  X: "55255",
  Y: "55222",
  Z: "71247",
  "0": "75557",
  "1": "26227",
  "2": "71747",
  "3": "71717",
  "4": "55711",
  "5": "74717",
  "6": "74757",
  "7": "71122",
  "8": "75757",
  "9": "75717",
  ".": "00002",
  ",": "00024",
  "!": "22202",
  "?": "71202",
  ":": "02020",
  "-": "00700",
  "+": "02720",
  "/": "11244",
  "'": "22000",
  "%": "51245",
  ">": "42124",
  "<": "12421",
  "♥": "57720",
};

export const textWidth = (t: string, scale = 1) => Math.max(0, t.length * 4 - 1) * scale;

export function canvasPainter(ctx: CanvasRenderingContext2D): Painter {
  const rect: Painter["rect"] = (x, y, w, h, colour) => {
    ctx.fillStyle = colour;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  return {
    rect,
    sprite(s, x, y, pal, flip) {
      s.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          const c = pal[row[flip ? row.length - 1 - i : i] as string];
          if (c) rect(Math.round(x) + i, Math.round(y) + j, 1, 1, c);
        }
      });
    },
    text(t, x, y, colour, align = "left", scale = 1) {
      const w = textWidth(t, scale);
      const x0 = Math.round(align === "center" ? x - w / 2 : align === "right" ? x - w : x);
      [...t.toUpperCase()].forEach((ch, n) => {
        const g = FONT[ch];
        if (!g) return;
        for (let j = 0; j < 5; j++) {
          const bits = Number(g[j]);
          for (let i = 0; i < 3; i++)
            if (bits & (4 >> i))
              rect(x0 + (n * 4 + i) * scale, y + j * scale, scale, scale, colour);
        }
      });
    },
  };
}
