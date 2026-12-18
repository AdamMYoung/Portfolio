import { ImageResponse } from "next/og";
import { IconMark } from "../icon-mark";

export const dynamic = "force-static";

// Maskable PWA icon: full bleed, with the monogram inside the central safe
// zone, so Android can crop it to any shape without adding a white plate.
export function GET() {
  return new ImageResponse(<IconMark size={512} shape="fullBleed" scale={0.42} />, {
    width: 512,
    height: 512,
  });
}
