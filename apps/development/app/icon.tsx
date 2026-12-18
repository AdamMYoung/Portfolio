import { ImageResponse } from "next/og";
import { IconMark } from "./icon-mark";

// Tab favicon plus the larger sizes browsers use for bookmarks, shortcuts and
// installed-app icons. Rounded with transparent corners: see icon-mark.tsx.
const SIZES = [48, 192, 512] as const;

export function generateImageMetadata() {
  return SIZES.map((s) => ({
    id: String(s),
    size: { width: s, height: s },
    contentType: "image/png",
  }));
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  const size = Number(await id) || 48;
  return new ImageResponse(<IconMark size={size} shape="rounded" />, { width: size, height: size });
}
