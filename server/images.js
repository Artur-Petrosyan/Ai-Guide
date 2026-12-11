// Images in lessons by authors. Only PNG, JPEG, WebP and GIF are taken (no SVG: it can carry scripts), recognised by
// their bytes, never by the file name or the type the browser declares. Each one is read far enough to know its size
// in pixels, and is stored without metadata: EXIF and XMP (where a phone writes the place a photo was taken, the
// camera and the time), IPTC, text chunks and comments are cut out, and so is anything after the image's end. The
// pixels themselves are not touched, so nothing is re-encoded. A JPEG keeps only its orientation, so a phone photo
// still shows the right way up.
import { HttpError } from "./http.js";

export const IMAGE_TYPES = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_SIDE = 10_000;
export const MAX_PIXELS = 40_000_000;

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const invalid = () => new HttpError(415, "image_invalid");

export function detectType(b) {
  if (b.length >= 8 && b.subarray(0, 8).equals(PNG_SIG)) return "png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "webp";
  if (b.length >= 6 && /^GIF8[79]a$/.test(b.toString("latin1", 0, 6))) return "gif";
  return null;
}

// --- PNG: a signature, then chunks (length, type, data, CRC). Text chunks, eXIf and tIME go; the rest is copied as is.
const PNG_DROP = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);
function png(b) {
  const out = [PNG_SIG];
  let i = 8, width = 0, height = 0, ended = false;
  while (i + 12 <= b.length) {
    const len = b.readUInt32BE(i);
    const type = b.toString("latin1", i + 4, i + 8);
    const end = i + 12 + len;
    if (end > b.length) throw invalid();
    if (i === 8) {
      if (type !== "IHDR" || len < 8) throw invalid();
      width = b.readUInt32BE(i + 8);
      height = b.readUInt32BE(i + 12);
    }
    if (!PNG_DROP.has(type)) out.push(b.subarray(i, end));
    i = end;
    if (type === "IEND") {
      ended = true;
      break; // whatever follows the end is not part of the image
    }
  }
  if (!ended) throw invalid();
  return { width, height, data: Buffer.concat(out) };
}

// --- JPEG: segments up to the first scan. APP0 (JFIF), APP2 with an ICC colour profile and APP14 (Adobe) stay;
// APP1 (EXIF, XMP), the other APPn (IPTC and others) and comments go. The orientation from EXIF is written back
// alone. The scan data is copied up to the last end marker.
const SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
function exifOrientation(seg) {
  // seg: the APP1 payload; "Exif\0\0", then a TIFF header and the first IFD
  if (seg.length < 14 || seg.toString("latin1", 0, 6) !== "Exif\0\0") return 0;
  const t = seg.subarray(6);
  const le = t.toString("latin1", 0, 2) === "II";
  if (!le && t.toString("latin1", 0, 2) !== "MM") return 0;
  const u16 = (o) => (le ? t.readUInt16LE(o) : t.readUInt16BE(o));
  const u32 = (o) => (le ? t.readUInt32LE(o) : t.readUInt32BE(o));
  const ifd = u32(4);
  if (ifd + 2 > t.length) return 0;
  const n = u16(ifd);
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + k * 12;
    if (e + 12 > t.length) return 0;
    if (u16(e) === 0x0112 && u16(e + 2) === 3) {
      const v = u16(e + 8);
      return v >= 1 && v <= 8 ? v : 0;
    }
  }
  return 0;
}
function orientationSegment(v) {
  // "Exif\0\0" + a big-endian TIFF header + one IFD with one entry: Orientation (0x0112, SHORT, 1, v)
  const s = Buffer.alloc(36);
  s.writeUInt16BE(0xffe1, 0);
  s.writeUInt16BE(34, 2);
  s.write("Exif\0\0", 4, "latin1");
  s.write("MM", 10, "latin1");
  s.writeUInt16BE(42, 12);
  s.writeUInt32BE(8, 14);
  s.writeUInt16BE(1, 18);
  s.writeUInt16BE(0x0112, 20);
  s.writeUInt16BE(3, 22);
  s.writeUInt32BE(1, 24);
  s.writeUInt16BE(v, 28);
  return s; // bytes 30–35: the rest of the value field and "no next IFD", all zero
}
function jpeg(b) {
  const keep = [];
  let i = 2, width = 0, height = 0, orientation = 0, scan = -1;
  while (i < b.length) {
    if (b[i] !== 0xff) throw invalid();
    while (b[i] === 0xff && i < b.length) i++; // fill bytes
    const m = b[i];
    const start = i - 1;
    i++;
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) continue; // markers without a length
    if (m === 0xd9) break;
    if (i + 2 > b.length) throw invalid();
    const len = b.readUInt16BE(i);
    const end = i + len;
    if (len < 2 || end > b.length) throw invalid();
    const payload = b.subarray(i + 2, end);
    if (SOF.has(m)) {
      if (len < 7) throw invalid();
      height = b.readUInt16BE(i + 3);
      width = b.readUInt16BE(i + 5);
    }
    if (m === 0xda) {
      scan = start;
      break;
    }
    const isApp = m >= 0xe0 && m <= 0xef;
    if (m === 0xe1 && !orientation) orientation = exifOrientation(payload);
    const keepIt = !isApp && m !== 0xfe
      ? true
      : m === 0xe0 || m === 0xee || (m === 0xe2 && payload.toString("latin1", 0, 12) === "ICC_PROFILE\0");
    if (keepIt) keep.push(b.subarray(start, end));
    i = end;
  }
  if (scan < 0 || !width || !height) throw invalid();
  const eoi = b.lastIndexOf(Buffer.from([0xff, 0xd9]));
  if (eoi <= scan) throw invalid();
  const parts = [b.subarray(0, 2)];
  if (orientation > 1) parts.push(orientationSegment(orientation));
  parts.push(...keep, b.subarray(scan, eoi + 2));
  return { width, height, data: Buffer.concat(parts) };
}

// --- WebP: a RIFF file of chunks. EXIF and XMP chunks go, and their flags in VP8X are cleared.
function webp(b) {
  const riffEnd = 8 + b.readUInt32LE(4);
  if (riffEnd > b.length || riffEnd < 20) throw invalid();
  const chunks = [];
  let i = 12, width = 0, height = 0, vp8x = -1;
  while (i + 8 <= riffEnd) {
    const fourcc = b.toString("latin1", i, i + 4);
    const size = b.readUInt32LE(i + 4);
    const d = i + 8;
    const end = d + size + (size & 1);
    if (d + size > riffEnd) throw invalid();
    if (fourcc === "VP8X" && size >= 10) {
      width = 1 + b.readUIntLE(d + 4, 3);
      height = 1 + b.readUIntLE(d + 7, 3);
      vp8x = chunks.length;
    } else if (fourcc === "VP8 " && !width && size >= 10) {
      if (b[d + 3] !== 0x9d || b[d + 4] !== 0x01 || b[d + 5] !== 0x2a) throw invalid();
      width = b.readUInt16LE(d + 6) & 0x3fff;
      height = b.readUInt16LE(d + 8) & 0x3fff;
    } else if (fourcc === "VP8L" && !width && size >= 5) {
      if (b[d] !== 0x2f) throw invalid();
      const bits = b.readUInt32LE(d + 1);
      width = (bits & 0x3fff) + 1;
      height = ((bits >> 14) & 0x3fff) + 1;
    }
    if (fourcc !== "EXIF" && fourcc !== "XMP ") chunks.push(Buffer.from(b.subarray(i, Math.min(end, riffEnd))));
    i = end;
  }
  if (!width || !height) throw invalid();
  if (vp8x >= 0) chunks[vp8x][8] &= ~0x0c; // the EXIF (0x08) and XMP (0x04) flags
  const body = Buffer.concat(chunks);
  const head = Buffer.alloc(12);
  head.write("RIFF", 0, "latin1");
  head.writeUInt32LE(4 + body.length, 4);
  head.write("WEBP", 8, "latin1");
  return { width, height, data: Buffer.concat([head, body]) };
}

// --- GIF: a header, a screen descriptor, then blocks. Comments and application blocks go, except the loop count
// (NETSCAPE2.0, ANIMEXTS1.0) that animations need.
function gif(b) {
  if (b.length < 13) throw invalid();
  const width = b.readUInt16LE(6);
  const height = b.readUInt16LE(8);
  const table = (packed) => (packed & 0x80 ? 3 * 2 ** ((packed & 7) + 1) : 0);
  const subBlocks = (i) => {
    while (i < b.length && b[i] !== 0) i += b[i] + 1;
    if (i >= b.length) throw invalid();
    return i + 1;
  };
  const out = [];
  let i = 13 + table(b[10]);
  out.push(b.subarray(0, i));
  for (;;) {
    if (i >= b.length) throw invalid();
    const start = i;
    if (b[i] === 0x3b) {
      out.push(b.subarray(i, i + 1));
      break;
    } else if (b[i] === 0x2c) {
      if (i + 10 > b.length) throw invalid();
      i = subBlocks(i + 10 + table(b[i + 9]) + 1);
      out.push(b.subarray(start, i));
    } else if (b[i] === 0x21) {
      const label = b[i + 1];
      const app = label === 0xff ? b.toString("latin1", i + 3, i + 14) : "";
      i = subBlocks(i + 2);
      if (label !== 0xfe && (label !== 0xff || app === "NETSCAPE2.0" || app === "ANIMEXTS1.0")) out.push(b.subarray(start, i));
    } else throw invalid();
  }
  return { width, height, data: Buffer.concat(out) };
}

const READERS = { png, jpeg, webp, gif };

// An upload → { type, mime, width, height, data } with the metadata removed, or an HttpError.
export function processImage(buf) {
  if (buf.length > MAX_IMAGE_BYTES) throw new HttpError(413, "image_too_big");
  const type = detectType(buf);
  if (!type) throw new HttpError(415, "image_type");
  let info;
  try {
    info = READERS[type](buf);
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw invalid(); // a read past the end of a broken file
  }
  const { width, height } = info;
  if (!width || !height || width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_PIXELS) {
    throw new HttpError(400, "image_dimensions");
  }
  return { type, mime: IMAGE_TYPES[type], width, height, data: info.data };
}
