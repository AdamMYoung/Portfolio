import { ImageResponse } from "next/og";
import { IconMark } from "./icon-mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Full bleed: iOS rounds the corners itself and fills transparency with black.
export default function AppleIcon() {
  return new ImageResponse(<IconMark size={180} shape="fullBleed" scale={0.58} />, size);
}
