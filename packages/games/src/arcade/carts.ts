import { blurdle8 } from "./blurdle.ts";
import type { Cartridge } from "./cartridge.ts";
import { goldenHour } from "./golden-hour.ts";
import { nightDrive } from "./night-drive.ts";
import { patterns } from "./patterns.ts";
import { peakBagger } from "./peak-bagger.ts";
import { stallKeeper } from "./stall-keeper.ts";

/** One for each app, then the one that isn't on the shelf until it's found. */
export const CARTS: readonly Cartridge[] = [
  peakBagger,
  stallKeeper,
  patterns,
  goldenHour,
  blurdle8,
];
export const HIDDEN_CART: Cartridge = nightDrive;
