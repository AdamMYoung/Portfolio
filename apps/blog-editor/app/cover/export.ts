import { type Cover, H, renderCover, W, withRecipe } from "@/lib/cover";

/** 4/3 of the drawing: sharp across a full-width post and as a shared link. */
const SCALE = 4 / 3;

const base64 = (b: ArrayBuffer) => {
  let s = "";
  for (const x of new Uint8Array(b)) s += String.fromCharCode(x);
  return btoa(s);
};

/** The page's two typefaces as CSS with the files inside. An SVG drawn as an
 *  image can't reach the page's fonts, so it has to bring its own. */
let fonts: Promise<string> | null = null;
function carriedFonts() {
  fonts ??= (async () => {
    const faces = [...document.styleSheets].flatMap((sheet) => {
      try {
        return [...sheet.cssRules].filter((r) => r instanceof CSSFontFaceRule);
      } catch {
        return []; // another site's stylesheet: not ours to read
      }
    });
    const wanted = faces.filter((f) => {
      const name = f.style.getPropertyValue("font-family").replace(/["']/g, "");
      const range = f.style.getPropertyValue("unicode-range");
      const latin = !range || /U\+0{0,4}-0*FF/i.test(range);
      if (!latin || /fallback/i.test(name)) return false;
      return (
        /VT323/i.test(name) ||
        (/IBM.?Plex.?Mono/i.test(name) && f.style.getPropertyValue("font-weight") === "600")
      );
    });
    const css = await Promise.all(
      wanted.map(async (f) => {
        const url = /url\(["']?([^"')]+)/.exec(f.style.getPropertyValue("src"))?.[1];
        if (!url) return "";
        const at = new URL(url, f.parentStyleSheet?.href ?? location.href);
        const file = await fetch(at).then((r) => (r.ok ? r.arrayBuffer() : null));
        if (!file) return "";
        const name = /VT323/i.test(f.style.getPropertyValue("font-family"))
          ? "VT323"
          : "IBM Plex Mono";
        return `@font-face{font-family:"${name}";font-weight:${f.style.getPropertyValue("font-weight") || 400};src:url(data:font/woff2;base64,${base64(file)}) format("woff2")}`;
      })
    );
    return css.join("");
  })().catch(() => {
    fonts = null; // try again next time
    return "";
  });
  return fonts;
}

/** The cover as an image that can be opened in the builder again. JPEG for the
 *  post, about a seventh of the size; PNG to keep or edit elsewhere. */
export async function toImage(
  cover: Cover,
  name: string,
  type: "image/png" | "image/jpeg"
): Promise<File> {
  const words = cover.title.trim() || cover.label.trim();
  const svg = renderCover(cover, words ? await carriedFonts() : "");
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(W * SCALE);
    canvas.height = Math.round(H * SCALE);
    const g = canvas.getContext("2d");
    if (!g) throw new Error("This browser can't make the image.");
    g.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, 0.92));
    if (!blob) throw new Error("This browser can't make the image.");
    const bytes = withRecipe(new Uint8Array(await blob.arrayBuffer()), cover);
    return new File([bytes as BlobPart], name, { type });
  } finally {
    URL.revokeObjectURL(url);
  }
}
