/**
 * Reports which photos carry GPS data and, only with --strip, removes it.
 * Coordinates are never printed. See the README, "Location data in photos".
 */
import { readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ExifReader from "exifreader";

const IMAGE = /\.(jpe?g|png|tiff?|webp|heic|heif|avif)$/i;
const GPS_POINTER = 0x8825;
// Bytes per value for each TIFF field type.
const TYPE_SIZE = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];

export const hasGps = (buffer) => {
  let tags;
  try {
    tags = ExifReader.load(buffer, { expanded: true });
  } catch (error) {
    if (error.name === "MetadataMissingError") return false;
    throw error;
  }
  return [tags.gps, tags.exif, tags.xmp].some((group) =>
    Object.keys(group ?? {}).some(
      (name) => name !== "GPS Info IFD Pointer" && (group === tags.gps || name.startsWith("GPS"))
    )
  );
};

/** Empties the GPS directory of one TIFF block, leaving every other byte where it was. */
const blankTiffGps = (file, start) => {
  const order = file.toString("latin1", start, start + 2);
  if (order !== "II" && order !== "MM") return;
  const le = order === "II";
  const u16 = (at) => (le ? file.readUInt16LE(at) : file.readUInt16BE(at));
  const u32 = (at) => (le ? file.readUInt32LE(at) : file.readUInt32BE(at));
  const blank = (from, length) => file.fill(0, from, Math.min(file.length, from + length));

  const ifd0 = start + u32(start + 4);
  for (let i = 0; i < u16(ifd0); i++) {
    const entry = ifd0 + 2 + i * 12;
    if (u16(entry) !== GPS_POINTER) continue;
    const gps = start + u32(entry + 8);
    const count = u16(gps);
    for (let j = 0; j < count; j++) {
      const field = gps + 2 + j * 12;
      const size = (TYPE_SIZE[u16(field + 2)] ?? 0) * u32(field + 4);
      if (size > 4) blank(start + u32(field + 8), size);
    }
    // A count of zero and no next directory: still valid TIFF.
    blank(gps, 2 + count * 12 + 4);
  }
};

const spaces = (match) => " ".repeat(match.length);

/** A copy of a JPEG without its location, the same length and not re-encoded.
 *  Camera settings and dates, which the placards show, are untouched. */
export const stripGps = (input) => {
  if (input[0] !== 0xff || input[1] !== 0xd8) throw new Error("only JPEG can be stripped");
  const file = Buffer.from(input);

  // Every EXIF block, including those of images appended after the first.
  for (let at = file.indexOf("Exif\0\0"); at !== -1; at = file.indexOf("Exif\0\0", at + 6)) {
    try {
      blankTiffGps(file, at + 6);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }

  // XMP can repeat the location as text. Latin-1 keeps one character per byte.
  const text = file
    .toString("latin1")
    .replace(/<rdf:RDF[\s\S]*?<\/rdf:RDF>/g, (xmp) =>
      xmp
        .replace(/<([\w-]+:GPS\w*)(?:\s[^>]*)?(?:\/>|>[\s\S]*?<\/\1>)/g, spaces)
        .replace(/\s[\w-]+:GPS\w*\s*=\s*(?:"[^"]*"|'[^']*')/g, spaces)
    );
  const out = Buffer.from(text, "latin1");

  if (hasGps(out)) throw new Error("location data is still there, so the file was left alone");
  return out;
};

const fromFolder = async (folder) => {
  const names = (await readdir(folder, { recursive: true })).filter((n) => IMAGE.test(n)).sort();
  return {
    names,
    read: (name) => readFile(path.join(folder, name)),
    write: async (name, data) => {
      const target = path.join(folder, name);
      const temp = `${target}.tmp`;
      try {
        await writeFile(temp, data, { flag: "wx" });
        await rename(temp, target);
      } finally {
        await rm(temp, { force: true });
      }
    },
  };
};

const fromBucket = async () => {
  const { GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } = await import(
    "@aws-sdk/client-s3"
  );
  const env = (name) => {
    if (!process.env[name]) throw new Error(`${name} is not set`);
    return process.env[name];
  };
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${env("CLOUDFLARE_ID")}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: env("S3_ACCESS_KEY"),
      secretAccessKey: env("S3_SECRET_ACCESS_KEY"),
    },
  });
  const Bucket = env("S3_BUCKET_NAME");

  const names = [];
  let ContinuationToken;
  do {
    const page = await client.send(new ListObjectsV2Command({ Bucket, ContinuationToken }));
    names.push(...(page.Contents ?? []).map((o) => o.Key).filter((key) => IMAGE.test(key)));
    ContinuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (ContinuationToken);

  const headers = new Map();
  return {
    names,
    read: async (Key) => {
      const object = await client.send(new GetObjectCommand({ Bucket, Key }));
      const { ContentType, CacheControl, ContentDisposition, Metadata } = object;
      headers.set(Key, { ContentType, CacheControl, ContentDisposition, Metadata });
      return Buffer.from(await object.Body.transformToByteArray());
    },
    write: (Key, Body) =>
      client.send(new PutObjectCommand({ Bucket, Key, Body, ...headers.get(Key) })),
  };
};

export const main = async (args, log = console.log) => {
  const strip = args.includes("--strip");
  const bucket = args.includes("--bucket");
  const rest = args.filter((a) => a !== "--strip" && a !== "--bucket");
  if (rest.length !== (bucket ? 0 : 1) || rest[0]?.startsWith("-")) {
    log("Usage: photo-gps.mjs <folder> [--strip]  or  photo-gps.mjs --bucket [--strip]");
    return 2;
  }

  const source = bucket ? await fromBucket() : await fromFolder(rest[0]);
  let found = 0;
  let failed = 0;
  for (const name of source.names) {
    try {
      const data = await source.read(name);
      if (!hasGps(data)) continue;
      found++;
      if (strip) await source.write(name, stripGps(data));
      log(`${strip ? "stripped" : "has GPS"}  ${name}`);
    } catch (error) {
      failed++;
      // The name only: a parser's message could quote what it read.
      const reason = /can be stripped|left alone/.test(error.message) ? error.message : error.name;
      log(`failed  ${name}: ${reason}`);
    }
  }
  log(`${source.names.length} photos checked, ${found} with GPS data, ${failed} failed.`);
  if (found && !strip) log("Nothing was changed. Add --strip to remove it.");
  return failed ? 1 : 0;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
