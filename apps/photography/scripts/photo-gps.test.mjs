import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import ExifReader from "exifreader";
import sharp from "sharp";

import { hasGps, main, stripGps } from "./photo-gps.mjs";

// Made-up coordinates on a generated image.
const jpeg = (extra = {}) =>
  sharp({ create: { width: 16, height: 16, channels: 3, background: "#888" } })
    .withExif({ IFD0: { Make: "Testcam", Model: "One" }, ...extra })
    .jpeg()
    .toBuffer();
const gps = { IFD3: { GPSLatitudeRef: "N", GPSLatitude: "12/1 34/1 56/1" } };

const withXmp = (file, body) => {
  const payload = Buffer.from(
    `http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">${body}</rdf:RDF></x:xmpmeta>`
  );
  const header = Buffer.from([0xff, 0xe1, 0, 0]);
  header.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([file.subarray(0, 2), header, payload, file.subarray(2)]);
};

test("strips the EXIF location and keeps the camera details", async () => {
  const before = await jpeg(gps);
  assert.equal(hasGps(before), true);
  const after = stripGps(before);
  assert.equal(hasGps(after), false);
  assert.equal(after.length, before.length);
  assert.equal(ExifReader.load(after).Make.description, "Testcam");
  assert.equal(ExifReader.load(after).Model.description, "One");
  assert.deepEqual(await sharp(after).raw().toBuffer(), await sharp(before).raw().toBuffer());
});

test("strips a location written in XMP and keeps the capture date", async () => {
  const before = withXmp(
    await jpeg(),
    `<rdf:Description xmlns:exif="http://ns.adobe.com/exif/1.0/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" exif:GPSLatitude="12,34.5N" photoshop:DateCreated="2020-01-02T03:04:05"><exif:GPSLongitude>1,2.3W</exif:GPSLongitude></rdf:Description>`
  );
  assert.equal(hasGps(before), true);
  const after = stripGps(before);
  assert.equal(hasGps(after), false);
  assert.doesNotMatch(after.toString("latin1"), /12,34\.5N|1,2\.3W/);
  assert.equal(ExifReader.load(after).DateCreated.description, "2020-01-02T03:04:05");
});

test("only --strip changes a file, and no coordinates are printed", async (t) => {
  const folder = await mkdtemp(path.join(tmpdir(), "gps-"));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const file = path.join(folder, "a.jpg");
  const original = await jpeg(gps);
  await writeFile(file, original);
  const lines = [];
  const log = (line) => lines.push(line);

  assert.equal(await main([folder], log), 0);
  assert.deepEqual(await readFile(file), original);
  assert.match(lines.join("\n"), /has GPS {2}a\.jpg/);

  assert.equal(await main([folder, "--strip"], log), 0);
  assert.equal(hasGps(await readFile(file)), false);
  assert.doesNotMatch(lines.join("\n"), /12|34|56/);
  assert.equal(await main([folder, "--stirp"], log), 2);
});
