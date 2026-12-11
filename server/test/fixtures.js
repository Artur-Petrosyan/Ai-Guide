// Small images built byte by byte, each carrying the metadata the server must cut out: a "secret" in text, "GPS"
// in EXIF or XMP, and bytes after the image's end. Real decoders aren't needed: the server never re-encodes pixels.
import { crc32, deflateSync } from "node:zlib";

const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

export function pngImage({ width = 2, height = 2, extra = true } = {}) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const rows = Buffer.alloc((width * 3 + 1) * Math.min(height, 4)); // enough rows for a valid tiny image
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    ...(extra ? [chunk("tEXt", Buffer.from("Author\0a secret person", "latin1")), chunk("eXIf", Buffer.from("MM\0*GPS 40.7N 74.0W"))] : []),
    chunk("IDAT", deflateSync(rows)),
    ...(extra ? [chunk("iTXt", Buffer.from("Comment\0\0\0\0\0secret note", "latin1"))] : []),
    chunk("IEND", Buffer.alloc(0)),
    ...(extra ? [Buffer.from("<script>after the end</script>")] : []),
  ]);
}

const seg = (marker, payload) => {
  const head = Buffer.alloc(4);
  head.writeUInt16BE(0xff00 | marker, 0);
  head.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([head, payload]);
};

// EXIF with Orientation = 6 and a GPS-looking string in the same segment.
function exif(orientation) {
  const t = Buffer.alloc(8 + 2 + 2 * 12 + 4);
  t.write("II", 0, "latin1");
  t.writeUInt16LE(42, 2);
  t.writeUInt32LE(8, 4);
  t.writeUInt16LE(2, 8);
  t.writeUInt16LE(0x010f, 10); // Make, ASCII: points elsewhere, doesn't matter here
  t.writeUInt16LE(2, 12);
  t.writeUInt32LE(4, 14);
  t.write("Cam", 18, "latin1");
  t.writeUInt16LE(0x0112, 22); // Orientation
  t.writeUInt16LE(3, 24);
  t.writeUInt32LE(1, 26);
  t.writeUInt16LE(orientation, 30);
  return Buffer.concat([Buffer.from("Exif\0\0", "latin1"), t, Buffer.from("GPS 40.7N 74.0W", "latin1")]);
}

export function jpegImage({ width = 3, height = 2, orientation = 6 } = {}) {
  const sof = Buffer.alloc(15);
  sof[0] = 8;
  sof.writeUInt16BE(height, 1);
  sof.writeUInt16BE(width, 3);
  sof[5] = 3;
  for (let c = 0; c < 3; c++) sof.set([c + 1, 0x11, 0], 6 + c * 3);
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    seg(0xe0, Buffer.from("JFIF\0\x01\x02\0\0\x01\0\x01\0\0", "latin1")),
    seg(0xe1, exif(orientation)),
    seg(0xe1, Buffer.from("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>GPS secret</x:xmpmeta>", "latin1")),
    seg(0xed, Buffer.from("Photoshop 3.0\0secret IPTC caption", "latin1")),
    seg(0xe2, Buffer.from("ICC_PROFILE\0\x01\x01colours", "latin1")),
    seg(0xfe, Buffer.from("secret comment", "latin1")),
    seg(0xdb, Buffer.alloc(65)), // a quantisation table
    seg(0xc0, sof),
    seg(0xda, Buffer.from([3, 1, 0, 2, 0x11, 3, 0x11, 0, 0x3f, 0])),
    Buffer.from([0x12, 0x34, 0xff, 0x00, 0x56]), // scan data, with a stuffed 0xFF
    Buffer.from([0xff, 0xd9]),
    Buffer.from("secret after the end", "latin1"),
  ]);
}

const riffChunk = (fourcc, data) => {
  const head = Buffer.alloc(8);
  head.write(fourcc, 0, "latin1");
  head.writeUInt32LE(data.length, 4);
  return Buffer.concat([head, data, data.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]);
};

export function webpImage({ width = 4, height = 3 } = {}) {
  const vp8x = Buffer.alloc(10);
  vp8x[0] = 0x08 | 0x04; // EXIF and XMP present
  vp8x.writeUIntLE(width - 1, 4, 3);
  vp8x.writeUIntLE(height - 1, 7, 3);
  const vp8l = Buffer.alloc(9);
  vp8l[0] = 0x2f;
  vp8l.writeUInt32LE((width - 1) | ((height - 1) << 14), 1);
  const body = Buffer.concat([
    riffChunk("VP8X", vp8x),
    riffChunk("VP8L", vp8l),
    riffChunk("EXIF", Buffer.from("MM\0*GPS 40.7N 74.0W", "latin1")),
    riffChunk("XMP ", Buffer.from("<x:xmpmeta>secret</x:xmpmeta>", "latin1")),
  ]);
  const head = Buffer.alloc(12);
  head.write("RIFF", 0, "latin1");
  head.writeUInt32LE(4 + body.length, 4);
  head.write("WEBP", 8, "latin1");
  return Buffer.concat([head, body, Buffer.from("secret after the end", "latin1")]);
}

export function gifImage({ width = 2, height = 2 } = {}) {
  const lsd = Buffer.alloc(7);
  lsd.writeUInt16LE(width, 0);
  lsd.writeUInt16LE(height, 2);
  lsd[4] = 0x80; // a global colour table of 2 colours
  const app = (id, data) => Buffer.concat([Buffer.from([0x21, 0xff, 11]), Buffer.from(id, "latin1"), Buffer.from([data.length]), data, Buffer.from([0])]);
  const desc = Buffer.alloc(10);
  desc[0] = 0x2c;
  desc.writeUInt16LE(width, 5);
  desc.writeUInt16LE(height, 7);
  return Buffer.concat([
    Buffer.from("GIF89a", "latin1"), lsd, Buffer.alloc(6), // header, screen, 2 colours
    Buffer.from([0x21, 0xfe, 14]), Buffer.from("secret comment", "latin1"), Buffer.from([0]),
    app("NETSCAPE2.0", Buffer.from([1, 0, 0])), // the loop count: kept
    app("XMP DataXMP", Buffer.from("GPS secret", "latin1")), // XMP: removed
    Buffer.from([0x21, 0xf9, 4, 0, 10, 0, 0, 0]), // graphic control: kept
    desc, Buffer.from([2, 2, 0x4c, 0x01, 0]), // image: LZW size, one sub-block, end
    Buffer.from([0x3b]),
    Buffer.from("secret after the end", "latin1"),
  ]);
}
