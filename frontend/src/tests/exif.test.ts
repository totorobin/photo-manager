import { describe, it, expect } from 'vitest';
import { extractExif, exifForResizedImage, injectExifIntoJpeg, injectExifIntoWebp } from '@/utils/exif';

const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const be32 = (n: number) => [(n >>> 24) & 0xff, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
const le32 = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >>> 24) & 0xff];

/**
 * Little-endian TIFF block like a camera writes it:
 * IFD0 = Orientation (6) + pointer to the Exif IFD; Exif IFD = PixelXDimension 4032, PixelYDimension 3024.
 */
function buildTiff(): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(68);
  const view = new DataView(buf.buffer);
  buf.set([0x49, 0x49, 0x2a, 0]); // "II*\0"
  view.setUint32(4, 8, true); // IFD0 offset
  view.setUint16(8, 2, true); // two entries
  entry(view, 10, 0x0112, 3, 6); // Orientation, SHORT
  entry(view, 22, 0x8769, 4, 38); // Exif IFD pointer, LONG
  view.setUint32(34, 0, true);
  view.setUint16(38, 2, true); // Exif IFD: two entries
  entry(view, 40, 0xa002, 4, 4032); // PixelXDimension, LONG
  entry(view, 52, 0xa003, 4, 3024); // PixelYDimension, LONG
  view.setUint32(64, 0, true);
  return buf;
}

function entry(view: DataView, at: number, tag: number, type: number, value: number) {
  view.setUint16(at, tag, true);
  view.setUint16(at + 2, type, true);
  view.setUint32(at + 4, 1, true);
  if (type === 3) view.setUint16(at + 8, value, true);
  else view.setUint32(at + 8, value, true);
}

/** JPEG: SOI, an APP1 segment holding the TIFF block, then the start of the scan. */
function buildJpeg(tiff: Uint8Array): Uint8Array {
  const segmentLength = 2 + 6 + tiff.length;
  return new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe1, (segmentLength >> 8) & 0xff, segmentLength & 0xff,
    ...ascii('Exif\0\0'),
    ...tiff,
    0xff, 0xda, 0x00, 0x02,
    0x00, 0x00,
  ]);
}

/** Plain WebP file with one lossy image chunk, like the canvas writes it. */
function buildPlainWebp(): Uint8Array<ArrayBuffer> {
  const payload = [0x10, 0x20, 0x30, 0x40];
  const body = [...ascii('WEBP'), ...ascii('VP8 '), ...le32(payload.length), ...payload];
  return new Uint8Array([...ascii('RIFF'), ...le32(body.length), ...body]);
}

/** Extended WebP as the canvas writes it: VP8X with the alpha flag, then the image chunk. */
function buildExtendedWebp(): Uint8Array<ArrayBuffer> {
  const vp8x = [0x10, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const payload = [0x10, 0x20, 0x30, 0x40];
  const body = [...ascii('WEBP'), ...ascii('VP8X'), ...le32(vp8x.length), ...vp8x, ...ascii('VP8 '), ...le32(payload.length), ...payload];
  return new Uint8Array([...ascii('RIFF'), ...le32(body.length), ...body]);
}

describe('extractExif', () => {
  it('reads the TIFF block of a JPEG', () => {
    const tiff = buildTiff();
    expect(Array.from(extractExif(buildJpeg(tiff)) ?? [])).toEqual(Array.from(tiff));
  });

  it('returns null for a JPEG without EXIF', () => {
    expect(extractExif(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x02, 0x00, 0x00]))).toBeNull();
  });

  it('reads the eXIf chunk of a PNG', () => {
    const tiff = buildTiff();
    const png = new Uint8Array([
      0x89, ...ascii('PNG'), 0x0d, 0x0a, 0x1a, 0x0a,
      ...be32(tiff.length), ...ascii('eXIf'), ...tiff, 0, 0, 0, 0,
      ...be32(0), ...ascii('IEND'), 0, 0, 0, 0,
    ]);
    expect(Array.from(extractExif(png) ?? [])).toEqual(Array.from(tiff));
  });

  it('returns null for a PNG without EXIF', () => {
    const png = new Uint8Array([0x89, ...ascii('PNG'), 0x0d, 0x0a, 0x1a, 0x0a, ...be32(0), ...ascii('IEND'), 0, 0, 0, 0]);
    expect(extractExif(png)).toBeNull();
  });

  it('returns null for any other bytes', () => {
    expect(extractExif(new Uint8Array(ascii('GIF89a')))).toBeNull();
    expect(extractExif(new Uint8Array([]))).toBeNull();
  });
});

describe('exifForResizedImage', () => {
  it('resets the orientation to 1: the pixels are already upright', () => {
    const out = exifForResizedImage(buildTiff(), 2560, 1707);
    expect(out).not.toBeNull();
    // First IFD0 entry: its value field is at 10 + 8
    expect(new DataView(out!.buffer).getUint16(18, true)).toBe(1);
  });

  it('sets the stored pixel size to the output size', () => {
    const out = exifForResizedImage(buildTiff(), 2560, 1707)!;
    const view = new DataView(out.buffer);
    // PixelXDimension and PixelYDimension entries in the Exif IFD
    expect(view.getUint32(48, true)).toBe(2560);
    expect(view.getUint32(60, true)).toBe(1707);
  });

  it('keeps the byte order and the pointer to the Exif IFD', () => {
    const tiff = buildTiff();
    const out = exifForResizedImage(tiff, 100, 100)!;
    // Byte order and the IFD0 pointer to the Exif IFD are untouched
    expect(Array.from(out.slice(0, 8))).toEqual(Array.from(tiff.slice(0, 8)));
    expect(new DataView(out.buffer).getUint32(30, true)).toBe(38);
  });

  it('does not modify the original block', () => {
    const tiff = buildTiff();
    exifForResizedImage(tiff, 100, 100);
    expect(new DataView(tiff.buffer).getUint16(18, true)).toBe(6);
  });

  it('returns null when the byte order is unknown', () => {
    const tiff = buildTiff();
    tiff[0] = 0x58;
    expect(exifForResizedImage(tiff, 100, 100)).toBeNull();
  });

  it('returns null when an offset points outside the block', () => {
    const tiff = buildTiff().slice(0, 20);
    expect(exifForResizedImage(tiff, 100, 100)).toBeNull();
  });
});

describe('injectExifIntoWebp', () => {
  it('switches a plain WebP to the extended format with the EXIF chunk', () => {
    const tiff = buildTiff();
    const out = injectExifIntoWebp(buildPlainWebp(), tiff, 2560, 1707);

    expect(String.fromCharCode(...out.subarray(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...out.subarray(8, 16))).toBe('WEBPVP8X');
    // Flags: EXIF bit (0x08); canvas size minus one on 24 bits, little-endian
    expect(out[20]).toBe(0x08);
    expect([out[24], out[25], out[26]]).toEqual([2559 & 0xff, 2559 >> 8, 0]);
    expect([out[27], out[28], out[29]]).toEqual([1706 & 0xff, 1706 >> 8, 0]);
  });

  it('writes a RIFF size that covers the whole file', () => {
    const out = injectExifIntoWebp(buildPlainWebp(), buildTiff(), 100, 100);
    const riffSize = new DataView(out.buffer).getUint32(4, true);
    expect(riffSize).toBe(out.length - 8);
  });

  it('keeps the image chunk and adds the EXIF chunk after it', () => {
    const out = injectExifIntoWebp(buildPlainWebp(), buildTiff(), 100, 100);
    const text = String.fromCharCode(...out);
    expect(text.indexOf('VP8 ')).toBeLessThan(text.indexOf('EXIF'));
  });

  it('pads an odd-sized EXIF block to an even length', () => {
    const tiff = buildTiff().slice(0, 67);
    const out = injectExifIntoWebp(buildPlainWebp(), tiff, 100, 100);
    expect(new DataView(out.buffer).getUint32(4, true)).toBe(out.length - 8);
    expect(out.length % 2).toBe(0);
  });

  it('can be read back with extractExif', () => {
    const tiff = exifForResizedImage(buildTiff(), 2560, 1707)!;
    const out = injectExifIntoWebp(buildPlainWebp(), tiff, 2560, 1707);
    expect(Array.from(extractExif(out) ?? [])).toEqual(Array.from(tiff));
  });

  it('updates the extended header written by the canvas (alpha flag kept)', () => {
    const canvasWebp = buildExtendedWebp();
    const out = injectExifIntoWebp(canvasWebp, buildTiff(), 2560, 1707);

    // A single VP8X chunk: the canvas one, with the alpha (0x10) and EXIF (0x08) flags
    const text = String.fromCharCode(...out);
    expect(text.split('VP8X').length - 1).toBe(1);
    expect(out[20]).toBe(0x18);
    expect([out[24], out[25], out[26]]).toEqual([2559 & 0xff, 2559 >> 8, 0]);
    expect([out[27], out[28], out[29]]).toEqual([1706 & 0xff, 1706 >> 8, 0]);
    expect(new DataView(out.buffer).getUint32(4, true)).toBe(out.length - 8);
    expect(text.indexOf('VP8 ')).toBeLessThan(text.indexOf('EXIF'));
  });

  it('keeps the EXIF block readable after the update', () => {
    const tiff = buildTiff();
    const out = injectExifIntoWebp(buildExtendedWebp(), tiff, 2560, 1707);
    expect(Array.from(extractExif(out) ?? [])).toEqual(Array.from(tiff));
  });

  it('returns files whose first chunk is not an image unchanged', () => {
    const body = [...ascii('WEBP'), ...ascii('ICCP'), ...le32(0)];
    const iccFirst = new Uint8Array([...ascii('RIFF'), ...le32(body.length), ...body]);
    expect(injectExifIntoWebp(iccFirst, buildTiff(), 100, 100)).toBe(iccFirst);
  });
});

/** JPEG as the encoder writes it: SOI, a JFIF header (APP0) when asked, then the scan. No metadata. */
function buildPlainJpeg(withJfif = true): Uint8Array<ArrayBuffer> {
  const jfif = withJfif
    ? [0xff, 0xe0, 0x00, 0x10, ...ascii('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0]
    : [];
  return new Uint8Array([0xff, 0xd8, ...jfif, 0xff, 0xda, 0x00, 0x02, 0x00, 0x00]);
}

describe('injectExifIntoJpeg', () => {
  it('adds an APP1 segment with the EXIF header and the TIFF block', () => {
    const tiff = buildTiff();
    const out = injectExifIntoJpeg(buildPlainJpeg(false), tiff);

    expect([out[0], out[1]]).toEqual([0xff, 0xd8]);
    expect([out[2], out[3]]).toEqual([0xff, 0xe1]);
    const length = (out[4] << 8) | out[5];
    expect(length).toBe(2 + 6 + tiff.length);
    expect(String.fromCharCode(...out.subarray(6, 12))).toBe('Exif\0\0');
  });

  it('keeps the JFIF header first, the EXIF segment right after it', () => {
    const out = injectExifIntoJpeg(buildPlainJpeg(true), buildTiff());
    // SOI (2 bytes) + APP0 (2 + 16 bytes)
    expect([out[20], out[21]]).toEqual([0xff, 0xe1]);
    expect(String.fromCharCode(...out.subarray(6, 11))).toBe('JFIF\0');
  });

  it('keeps the scan data after the EXIF segment', () => {
    const jpeg = buildPlainJpeg(true);
    const out = injectExifIntoJpeg(jpeg, buildTiff());
    expect(out.subarray(out.length - 6)).toEqual(jpeg.subarray(jpeg.length - 6));
    expect(out.length).toBe(jpeg.length + 2 + 2 + 6 + buildTiff().length);
  });

  it('can be read back with extractExif', () => {
    const tiff = exifForResizedImage(buildTiff(), 2560, 1707)!;
    const out = injectExifIntoJpeg(buildPlainJpeg(), tiff);
    expect(Array.from(extractExif(out) ?? [])).toEqual(Array.from(tiff));
  });

  it('returns the file unchanged when it is not a JPEG', () => {
    const notJpeg = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]);
    expect(injectExifIntoJpeg(notJpeg, buildTiff())).toBe(notJpeg);
  });

  it('returns the file unchanged when the EXIF block does not fit in one segment', () => {
    const jpeg = buildPlainJpeg();
    expect(injectExifIntoJpeg(jpeg, new Uint8Array(65528))).toBe(jpeg);
  });
});
