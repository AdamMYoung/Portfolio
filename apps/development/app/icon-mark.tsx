// The "AY" monogram shared by every generated icon.
//
// `rounded` icons (browser tabs, installed-app "any" icons) are a rounded square
// on a transparent background, so no light edge shows around them on any tab
// strip, bookmark bar or search result. `fullBleed` icons (Apple touch icon and
// the maskable PWA icon) fill the whole canvas, because iOS and Android crop
// them to their own shape and fill any transparency with white or black.

const BG = "#05010f";
const FG = "#9d8bff";

export function IconMark({
  size,
  shape,
  scale = 0.62,
}: {
  size: number;
  shape: "rounded" | "fullBleed";
  scale?: number;
}) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", background: "transparent" }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BG,
          borderRadius: shape === "rounded" ? Math.round(size * 0.22) : 0,
          color: FG,
          fontSize: Math.round(size * scale),
          fontWeight: 700,
          fontFamily: "monospace",
          letterSpacing: -Math.round(size * 0.02),
        }}
      >
        AY
      </div>
    </div>
  );
}
