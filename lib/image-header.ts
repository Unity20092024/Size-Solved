import { limits, validSize, type Format, type Size } from "./geometry";
export type Header = Size & { format: Format };
const invalid = () =>
  new Error("This image is damaged or incomplete. Try another copy.");
const heifBrands = new Set([
  "heic",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "hevm",
  "hevs",
  "mif1",
  "msf1",
]);
function isHeif(
  view: DataView,
  ascii: (offset: number, length: number) => string,
) {
  if (view.byteLength < 16 || ascii(4, 4) !== "ftyp") return false;
  const size = view.getUint32(0);
  if (size < 16 || size > view.byteLength || size % 4 !== 0) return false;
  const brands = [ascii(8, 4)];
  for (let offset = 16; offset + 4 <= Math.min(size, 4096); offset += 4) {
    brands.push(ascii(offset, 4));
  }
  return (
    !brands.some((brand) => brand === "avif" || brand === "avis") &&
    brands.some((brand) => heifBrands.has(brand))
  );
}

export function inspect(buffer: ArrayBuffer): Header {
  const view = new DataView(buffer);
  const ascii = (offset: number, length: number) =>
    String.fromCharCode(...new Uint8Array(buffer, offset, length));
  let header: Header | undefined;
  try {
    if (
      view.getUint32(0) === 0x89504e47 &&
      view.getUint32(4) === 0x0d0a1a0a &&
      ascii(12, 4) === "IHDR"
    ) {
      header = {
        format: "image/png",
        width: view.getUint32(16),
        height: view.getUint32(20),
      };
      for (let offset = 8; offset + 12 <= view.byteLength;) {
        const type = ascii(offset + 4, 4);
        if (type === "acTL")
          throw new Error(
            "Animated PNG images are unsupported. Export a single frame first.",
          );
        if (type === "IDAT") break;
        offset += view.getUint32(offset) + 12;
      }
    } else if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
      for (let offset = 12; offset + 8 <= view.byteLength;) {
        const type = ascii(offset, 4),
          data = offset + 8,
          length = view.getUint32(offset + 4, true);
        if (length > view.byteLength - data) throw invalid();
        if (
          type === "ANIM" ||
          type === "ANMF" ||
          (type === "VP8X" && view.getUint8(data) & 2)
        )
          throw new Error(
            "Animated WebP images are unsupported. Export a single frame first.",
          );
        if (type === "VP8X" && length >= 10) {
          const uint24 = (i: number) =>
            view.getUint16(i, true) + view.getUint8(i + 2) * 65536;
          header = {
            format: "image/webp",
            width: 1 + uint24(data + 4),
            height: 1 + uint24(data + 7),
          };
        } else if (
          !header &&
          type === "VP8L" &&
          length >= 5 &&
          view.getUint8(data) === 0x2f
        ) {
          const bits = view.getUint32(data + 1, true);
          header = {
            format: "image/webp",
            width: 1 + (bits & 0x3fff),
            height: 1 + ((bits >>> 14) & 0x3fff),
          };
        } else if (!header && type === "VP8 " && length >= 10) {
          header = {
            format: "image/webp",
            width: view.getUint16(data + 6, true) & 0x3fff,
            height: view.getUint16(data + 8, true) & 0x3fff,
          };
        }
        offset = data + length + (length % 2);
      }
    } else if (view.getUint16(0) === 0xffd8) {
      for (let offset = 2; offset < view.byteLength;) {
        if (view.getUint8(offset++) !== 0xff) throw invalid();
        while (view.getUint8(offset) === 0xff) offset++;
        const marker = view.getUint8(offset++);
        if (marker === 0xda || marker === 0xd9) break;
        const length = view.getUint16(offset);
        if (length < 2 || offset + length > view.byteLength) throw invalid();
        if (
          [
            0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd,
            0xce, 0xcf,
          ].includes(marker)
        ) {
          header = {
            format: "image/jpeg",
            height: view.getUint16(offset + 3),
            width: view.getUint16(offset + 5),
          };
          break;
        }
        offset += length;
      }
    }
  } catch (error) {
    if (error instanceof RangeError) throw invalid();
    throw error;
  }
  if (!header) {
    if (isHeif(view, ascii))
      throw new Error(
        "This image is HEIC or HEIF. In Photos, share it with Options → Most Compatible where available, or export a JPEG copy, then choose that copy here.",
      );
    throw new Error("Choose a valid JPG, PNG or WebP image.");
  }
  if (!validSize(header))
    throw new Error(
      "Choose an image within 8,192 pixels per side and 24 megapixels.",
    );
  return header;
}
export async function readInput(file: File) {
  if (!file.size) throw new Error("This file is empty. Choose another image.");
  if (file.size > limits.bytes)
    throw new Error("Choose an image smaller than 25 MiB.");
  const header = inspect(await file.arrayBuffer());
  return { header, blob: file.slice(0, file.size, header.format) };
}
export async function verifyOutput(blob: Blob, expected: Size, format: Format) {
  if (blob.type !== format)
    throw new Error(
      "This browser could not encode the selected format. Try another format.",
    );
  const actual = inspect(await blob.arrayBuffer());
  if (
    actual.format !== format ||
    actual.width !== expected.width ||
    actual.height !== expected.height
  )
    throw new Error(
      "The browser produced an image with unexpected dimensions or format. Try again or choose a different format.",
    );
  return { ...actual, bytes: blob.size };
}
