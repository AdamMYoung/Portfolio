import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import ExifReader from "exifreader";
import { type Color, getDominantColor } from "../color";
import { AWSImageRepository } from "../image";
import { mapLimit } from "../mapLimit";

dayjs.extend(customParseFormat);

export type ImageExif = {
  height: number;
  width: number;
  make: string;
  model: string;
  aperture: string;
  exposure: string;
  focalLength: string;
  lens: string;
  iso: string;
  captureDate: string;
};

export type Image = {
  path: string;
  exif: ImageExif;
  color: Color;
};

const imageRepository = new AWSImageRepository();

const getExifData = (exif: object, keys: string[]): string[] => {
  const tags = exif as Record<string, { description?: string } | undefined>;
  return keys.map((key) => tags[key]?.description ?? "N/A");
};

let cached: Promise<Image[]> | null = null;

/** Every photo, with EXIF and dominant colour. Downloads and decodes the whole
 *  bucket, so it's memoised per process: /gallery and /list share one pass
 *  when they build in the same worker, and `next dev` doesn't redo it on every
 *  request (restart dev to pick up new photos). A failure isn't cached. */
export const getImages = (): Promise<Image[]> => {
  cached ??= loadImages().catch((error) => {
    cached = null;
    throw error;
  });
  return cached;
};

const loadImages = async (): Promise<Image[]> => {
  const files = await imageRepository.getImages();

  // sharp (in getDominantColor) decodes a full JPEG per call; cap how many
  // run at once so a large collection doesn't spike memory during the build.
  const images = await mapLimit(files, 12, async (file) => {
    const exifData = ExifReader.load(file.data);
    const color = await getDominantColor(file.data);

    const [height, width, make, model, aperture, exposure, focalLength, lens, iso, captureDate] =
      getExifData(exifData, [
        "Image Height",
        "Image Width",
        "Make",
        "Model",
        "FNumber",
        "ExposureTime",
        "FocalLength",
        "LensModel",
        "ISOSpeedRatings",
        "DateCreated",
      ]);

    return {
      path: file.path,
      color,
      exif: {
        height: parseInt(height, 10),
        width: parseInt(width, 10),
        make,
        model,
        aperture,
        exposure,
        focalLength,
        lens,
        iso,
        captureDate,
      },
    };
  });

  return images.sort((a, b) => {
    const aDate = dayjs(a.exif.captureDate, "YYYY:MM:DD HH:mm:ss");
    const bDate = dayjs(b.exif.captureDate, "YYYY:MM:DD HH:mm:ss");

    return bDate.diff(aDate);
  });
};
