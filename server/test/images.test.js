// node --test server/test  — what the server keeps of an uploaded image, and what it refuses.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { MAX_IMAGE_BYTES, processImage } from "../images.js";
import { gifImage, jpegImage, pngImage, webpImage } from "./fixtures.js";

const text = (b) => b.toString("latin1");
const clean = (b) => {
  assert.doesNotMatch(text(b), /secret|GPS|xmpmeta|<script>/);
};
const refused = (buf, status, code) => assert.throws(() => processImage(buf), (e) => e.status === status && e.code === code);

describe("images: metadata is removed, pixels are kept", () => {
  test("PNG: text chunks, eXIf and bytes after IEND go; IHDR and IDAT stay", () => {
    const src = pngImage({ width: 3, height: 2 });
    const out = processImage(src);
    assert.deepEqual([out.type, out.mime, out.width, out.height], ["png", "image/png", 3, 2]);
    clean(out.data);
    assert.ok(text(out.data).endsWith("IEND\xaeB`\x82"));
    assert.deepEqual(processImage(out.data).data, out.data); // nothing more to remove
    assert.deepEqual(processImage(pngImage({ extra: false })).data, pngImage({ extra: false })); // a clean file stays as it is
  });

  test("JPEG: EXIF, XMP, IPTC and comments go; the orientation and the colour profile stay", () => {
    const out = processImage(jpegImage({ width: 3, height: 2, orientation: 6 }));
    assert.deepEqual([out.type, out.width, out.height], ["jpeg", 3, 2]);
    clean(out.data);
    assert.match(text(out.data), /ICC_PROFILE/);
    assert.match(text(out.data), /JFIF/);
    const at = out.data.indexOf("Exif\0\0", 0, "latin1");
    assert.ok(at > 0);
    assert.equal(out.data.readUInt16BE(at + 6 + 8 + 2), 0x0112); // the one entry: Orientation
    assert.equal(out.data.readUInt16BE(at + 6 + 8 + 10), 6);
    assert.deepEqual([...out.data.subarray(-2)], [0xff, 0xd9]); // ends at EOI
    // upright photos get no EXIF at all
    assert.equal(processImage(jpegImage({ orientation: 1 })).data.indexOf("Exif", 0, "latin1"), -1);
  });

  test("WebP: EXIF and XMP chunks go, their flags are cleared, the RIFF size is right", () => {
    const out = processImage(webpImage({ width: 4, height: 3 }));
    assert.deepEqual([out.type, out.width, out.height], ["webp", 4, 3]);
    clean(out.data);
    assert.equal(out.data.readUInt32LE(4), out.data.length - 8);
    assert.equal(out.data[20] & 0x0c, 0);
  });

  test("GIF: comments and XMP go; the loop count stays", () => {
    const out = processImage(gifImage({ width: 2, height: 2 }));
    assert.deepEqual([out.type, out.width, out.height], ["gif", 2, 2]);
    clean(out.data);
    assert.match(text(out.data), /NETSCAPE2\.0/);
    assert.equal(out.data.at(-1), 0x3b);
  });
});

describe("images: what is refused", () => {
  test("anything that isn't PNG, JPEG, WebP or GIF — SVG included", () => {
    refused(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 415, "image_type");
    refused(Buffer.from("GIF87"), 415, "image_type");
    refused(Buffer.from("%PDF-1.7"), 415, "image_type");
  });
  test("a broken file", () => {
    refused(pngImage().subarray(0, 40), 415, "image_invalid");
    refused(jpegImage().subarray(0, 30), 415, "image_invalid");
    refused(webpImage().subarray(0, 24), 415, "image_invalid");
    refused(gifImage().subarray(0, 20), 415, "image_invalid");
  });
  test("too many pixels or too many bytes", () => {
    refused(pngImage({ width: 20_000, height: 10 }), 400, "image_dimensions");
    refused(pngImage({ width: 8_000, height: 8_000 }), 400, "image_dimensions"); // 64 Mpx
    refused(Buffer.concat([pngImage(), Buffer.alloc(MAX_IMAGE_BYTES)]), 413, "image_too_big");
  });
});
