// EXIF metadata: read it from the original file, keep it in the WebP or JPEG output.
// The canvas drops every metadata block, so the TIFF block is copied back by hand.

const EXIF_HEADER = 'Exif\0\0';
const TAG_ORIENTATION = 0x0112;
const TAG_EXIF_IFD = 0x8769;
const TAG_PIXEL_X = 0xa002;
const TAG_PIXEL_Y = 0xa003;
const TYPE_SHORT = 3;
const TYPE_LONG = 4;

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

function u32le(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

function u32be(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
}

/** Raw TIFF block of the EXIF metadata of a JPEG, PNG or WebP file, or null when there is none. */
export function extractExif(bytes: Uint8Array): Uint8Array | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return extractFromJpeg(bytes);
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return extractFromWebp(bytes);
  if (bytes[0] === 0x89 && ascii(bytes, 1, 3) === 'PNG') return extractFromPng(bytes);
  return null;
}

function extractFromJpeg(bytes: Uint8Array): Uint8Array | null {
  let p = 2;
  while (p + 4 <= bytes.length && bytes[p] === 0xff) {
    const marker = bytes[p + 1];
    // Start of the image data: the metadata segments are over
    if (marker === 0xda) break;
    const end = p + 2 + ((bytes[p + 2] << 8) | bytes[p + 3]);
    const data = p + 4;
    if (marker === 0xe1 && ascii(bytes, data, 6) === EXIF_HEADER && end <= bytes.length) {
      return bytes.subarray(data + 6, end);
    }
    p = end;
  }
  return null;
}

function extractFromWebp(bytes: Uint8Array): Uint8Array | null {
  let p = 12;
  while (p + 8 <= bytes.length) {
    const size = u32le(bytes, p + 4);
    const data = p + 8;
    if (ascii(bytes, p, 4) === 'EXIF') {
      const payload = bytes.subarray(data, Math.min(data + size, bytes.length));
      return ascii(payload, 0, 6) === EXIF_HEADER ? payload.subarray(6) : payload;
    }
    // Chunks are padded to an even size
    p = data + size + (size & 1);
  }
  return null;
}

function extractFromPng(bytes: Uint8Array): Uint8Array | null {
  let p = 8;
  while (p + 12 <= bytes.length) {
    const size = u32be(bytes, p);
    const type = ascii(bytes, p + 4, 4);
    if (type === 'eXIf') return bytes.subarray(p + 8, Math.min(p + 8 + size, bytes.length));
    if (type === 'IEND') break;
    // length + type + data + CRC
    p += 12 + size;
  }
  return null;
}

/**
 * Copy of the TIFF block for the resized image: the pixels are already turned upright,
 * so the orientation is reset to 1, and the stored pixel size becomes the output size.
 * Returns null when the block is malformed.
 */
export function exifForResizedImage(tiff: Uint8Array, width: number, height: number): Uint8Array | null {
  const out = tiff.slice();
  const byteOrder = ascii(out, 0, 2);
  if (byteOrder !== 'II' && byteOrder !== 'MM') return null;
  const view = new DataView(out.buffer);
  const le = byteOrder === 'II';
  try {
    patchIfd(view, le, view.getUint32(4, le), width, height, true);
    return out;
  } catch {
    // An offset points outside the block
    return null;
  }
}

function patchIfd(view: DataView, le: boolean, offset: number, width: number, height: number, isRoot: boolean): void {
  const count = view.getUint16(offset, le);
  for (let i = 0; i < count; i++) {
    const entry = offset + 2 + i * 12;
    const tag = view.getUint16(entry, le);
    const type = view.getUint16(entry + 2, le);
    if (tag === TAG_ORIENTATION) writeNumber(view, le, entry, type, 1);
    else if (tag === TAG_PIXEL_X) writeNumber(view, le, entry, type, width);
    else if (tag === TAG_PIXEL_Y) writeNumber(view, le, entry, type, height);
    else if (tag === TAG_EXIF_IFD && isRoot) patchIfd(view, le, view.getUint32(entry + 8, le), width, height, false);
  }
}

/** Writes a single value in the entry's value field, when its type is a number. */
function writeNumber(view: DataView, le: boolean, entry: number, type: number, value: number): void {
  if (type === TYPE_SHORT) view.setUint16(entry + 8, value, le);
  else if (type === TYPE_LONG) view.setUint32(entry + 8, value, le);
}

function chunk(fourcc: string, payload: Uint8Array): Uint8Array {
  const padded = payload.length + (payload.length & 1);
  const out = new Uint8Array(8 + padded);
  for (let i = 0; i < 4; i++) out[i] = fourcc.charCodeAt(i);
  const size = payload.length;
  out.set([size & 0xff, (size >> 8) & 0xff, (size >> 16) & 0xff, (size >>> 24) & 0xff], 4);
  out.set(payload, 8);
  return out;
}

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/**
 * Adds the EXIF block to a WebP file, as the canvas writes it: the extended header (VP8X)
 * is updated with the EXIF flag and the output size, then the EXIF chunk is appended.
 * A plain WebP (lossy or lossless image chunk first) gets an extended header first.
 * Files with another first chunk are returned unchanged.
 */
export function injectExifIntoWebp(
  webp: Uint8Array<ArrayBuffer>,
  tiff: Uint8Array,
  width: number,
  height: number
): Uint8Array<ArrayBuffer> {
  const first = ascii(webp, 12, 4);
  if (first !== 'VP8X' && first !== 'VP8 ' && first !== 'VP8L') return webp;

  const w = width - 1;
  const h = height - 1;
  const images = webp.subarray(12);
  let head: Uint8Array;
  let rest: Uint8Array;
  if (first === 'VP8X') {
    // Keep the header's other flags (alpha...) and the chunk after it
    head = images.slice(0, 18);
    rest = images.subarray(18);
    head[8] |= 0x08; // EXIF flag
  } else {
    // Flags: EXIF bit, no other feature
    head = chunk('VP8X', new Uint8Array([0x08, 0, 0, 0, 0, 0, 0, 0, 0, 0]));
    rest = images;
  }
  // Canvas size minus one, on 24 bits, little-endian
  head.set([w & 0xff, (w >> 8) & 0xff, (w >> 16) & 0xff, h & 0xff, (h >> 8) & 0xff, (h >> 16) & 0xff], 12);
  const body = concat([head, rest, chunk('EXIF', tiff)]);
  const header = concat([new Uint8Array([0x52, 0x49, 0x46, 0x46]), new Uint8Array(4), new Uint8Array([0x57, 0x45, 0x42, 0x50])]);
  const size = body.length + 4;
  header.set([size & 0xff, (size >> 8) & 0xff, (size >> 16) & 0xff, (size >>> 24) & 0xff], 4);
  return concat([header, body]);
}

/**
 * Adds the EXIF block to a JPEG file as an APP1 segment. The segment goes right after the
 * start-of-image marker, or after the JFIF header (APP0) when the encoder wrote one.
 * Returns the file unchanged when it is not a JPEG, or when the block does not fit in one segment.
 */
export function injectExifIntoJpeg(jpeg: Uint8Array<ArrayBuffer>, tiff: Uint8Array): Uint8Array<ArrayBuffer> {
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return jpeg;
  // Segment length counts itself (2 bytes) and the Exif header
  const length = 2 + EXIF_HEADER.length + tiff.length;
  if (length > 0xffff) return jpeg;

  let at = 2;
  if (jpeg[2] === 0xff && jpeg[3] === 0xe0) at += 2 + ((jpeg[4] << 8) | jpeg[5]);
  const segment = concat([
    new Uint8Array([0xff, 0xe1, (length >> 8) & 0xff, length & 0xff]),
    Uint8Array.from(EXIF_HEADER, (c) => c.charCodeAt(0)),
    tiff,
  ]);
  return concat([jpeg.subarray(0, at), segment, jpeg.subarray(at)]);
}
