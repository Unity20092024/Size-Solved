export const limits = {
  bytes: 25 * 1024 ** 2,
  dimension: 8192,
  pixels: 24_000_000,
  memory: 320 * 1024 ** 2,
};
export type Size = { width: number; height: number };
export type Method = "fit" | "crop" | "pad" | "stretch";
export type Format = "image/jpeg" | "image/png" | "image/webp";
export const formats = {
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WebP",
} satisfies Record<Format, string>;
export const presets = [
  [100, 100],
  [256, 256],
  [300, 300],
  [400, 400],
  [512, 512],
  [600, 600],
  [800, 800],
  [1024, 500],
  [1024, 1024],
  [1080, 1080],
  [1080, 1350],
  [1080, 1920],
  [1280, 720],
  [1920, 1080],
].map(([width, height]) => ({ width, height }));
export const dimensions = ({ width, height }: Size) => width + " × " + height;
export function validSize({ width, height }: Size) {
  return (
    [width, height].every(
      (n) => Number.isInteger(n) && n > 0 && n <= limits.dimension,
    ) && width * height <= limits.pixels
  );
}
export function proportional(value: number, multiplier: number) {
  return Math.max(1, Math.round(value * multiplier));
}
export function geometry(
  source: Size,
  target: Size,
  method: Method,
  position = { x: 50, y: 50 },
) {
  const scale = Math.min(
    target.width / source.width,
    target.height / source.height,
  );
  const fit = {
    width: proportional(source.width, scale),
    height: proportional(source.height, scale),
  };
  const output = method === "fit" ? fit : target;
  let sw = source.width,
    sh = source.height;
  if (method === "crop") {
    sw = Math.min(sw, (sh * target.width) / target.height);
    sh = Math.min(sh, (source.width * target.height) / target.width);
  }
  const draw = method === "pad" ? fit : output;
  return {
    output,
    draw,
    sx: ((source.width - sw) * position.x) / 100,
    sy: ((source.height - sh) * position.y) / 100,
    sw,
    sh,
    dx: Math.floor((output.width - draw.width) / 2),
    dy: Math.floor((output.height - draw.height) / 2),
  };
}
export function targetBytes(value: string, unit: "KB" | "MB") {
  if (!value.trim()) return undefined;
  const bytes = Math.floor(Number(value) * (unit === "KB" ? 1000 : 1_000_000));
  if (!Number.isSafeInteger(bytes) || bytes < 1)
    throw new Error("Enter a positive file size of at least one byte.");
  return bytes;
}
export function fileName(name: string, size: Size, format: Format) {
  const base =
    name
      .replace(/\.[^.]*$/, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100) || "image";
  return (
    base +
    "-" +
    size.width +
    "x" +
    size.height +
    "." +
    formats[format].toLowerCase()
  );
}
export function readableBytes(bytes: number) {
  if (bytes < 1000) return bytes + " B";
  return bytes < 1e6
    ? (bytes / 1000).toFixed(1) + " KB"
    : (bytes / 1e6).toFixed(2) + " MB";
}
