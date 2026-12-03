import { describe, expect, it } from "vitest";
import sharp from "sharp";
import {
  fileName,
  geometry,
  limits,
  presets,
  proportional,
  targetBytes,
  validSize,
} from "../lib/geometry";
import { inspect, readInput, verifyOutput } from "../lib/image-header";
import { encodeWithinTarget } from "../lib/encoding";

const source = { width: 400, height: 200 };
const target = { width: 100, height: 100 };
describe("dimensions and geometry", () => {
  it("accepts whole positive dimensions inside both limits", () => {
    expect(validSize(target)).toBe(true);
    for (const width of [NaN, 0, -1, 1.2, 8193, Infinity])
      expect(validSize({ ...target, width })).toBe(false);
    expect(validSize({ width: 8000, height: 8000 })).toBe(false);
    expect(proportional(3, 0.1)).toBe(1);
    expect(proportional(250, 0.5)).toBe(125);
  });
  it("fits and pads without distortion", () => {
    expect(geometry(source, target, "fit").output).toEqual({
      width: 100,
      height: 50,
    });
    expect(geometry(source, target, "pad")).toMatchObject({
      output: target,
      draw: { width: 100, height: 50 },
      dx: 0,
      dy: 25,
    });
  });
  it("crops and applies focal position", () => {
    expect(geometry(source, target, "crop", { x: 75, y: 50 })).toMatchObject({
      output: target,
      sw: 200,
      sh: 200,
      sx: 150,
      sy: 0,
    });
    expect(
      geometry({ width: 200, height: 400 }, target, "crop", { x: 50, y: 100 }),
    ).toMatchObject({ sw: 200, sh: 200, sx: 0, sy: 200 });
  });
  it("stretches to exact size", () => {
    expect(geometry(source, target, "stretch")).toMatchObject({
      output: target,
      draw: target,
      sw: 400,
      sh: 200,
      dx: 0,
      dy: 0,
    });
  });
  it("keeps all 14 unique presets inside safety limits", () => {
    expect(presets).toHaveLength(14);
    expect(new Set(presets.map((p) => p.width + "x" + p.height)).size).toBe(14);
    expect(presets.every(validSize)).toBe(true);
  });
  it("uses decimal size units and safe filenames", () => {
    expect(targetBytes("2.4", "KB")).toBe(2400);
    expect(targetBytes("1.2", "MB")).toBe(1200000);
    expect(targetBytes("", "KB")).toBeUndefined();
    expect(() => targetBytes("-5", "KB")).toThrow();
    expect(fileName("../flower №1.webp", target, "image/jpeg")).toBe(
      "flower-1-100x100.jpg",
    );
  });
});
describe("file validation and verification", () => {
  const input = () =>
    sharp({
      create: {
        width: 12,
        height: 9,
        channels: 4,
        background: { r: 10, g: 40, b: 90, alpha: 0.5 },
      },
    });
  it.each(["jpeg", "png", "webp"] as const)(
    "identifies actual %s content",
    async (format) => {
      const bytes = await input().toFormat(format).toBuffer();
      const blob = new Blob([Uint8Array.from(bytes)], {
        type: "image/" + format,
      });
      expect(inspect(await blob.arrayBuffer())).toEqual({
        format: "image/" + format,
        width: 12,
        height: 9,
      });
      const file = new File([blob], "misleading.svg", {
        type: "image/svg+xml",
      });
      expect((await readInput(file)).blob.type).toBe("image/" + format);
    },
  );
  it("rejects empty, corrupt, unsupported and oversized input", async () => {
    await expect(readInput(new File([], "empty.png"))).rejects.toThrow("empty");
    await expect(
      readInput(new File(["<svg>Hello</svg>"], "image.png")),
    ).rejects.toThrow("valid JPG");
    await expect(
      readInput(new File([new Uint8Array(limits.bytes + 1)], "large.png")),
    ).rejects.toThrow("25 MiB");
    const png = Uint8Array.from(await input().png().toBuffer());
    new DataView(png.buffer).setUint32(16, 9000);
    expect(() => inspect(png.buffer)).toThrow("8,192");
  });
  it("rejects animated PNG and WebP headers", async () => {
    const png = Uint8Array.from(await input().png().toBuffer());
    png.set([97, 99, 84, 76], 12 + 25);
    expect(() => inspect(png.buffer)).toThrow("Animated PNG");
    const webp = Uint8Array.from(await input().webp().toBuffer());
    webp[20] |= 2;
    expect(() => inspect(webp.buffer)).toThrow("Animated WebP");
  });
  it("verifies format bytes, dimensions and actual size", async () => {
    const png = Uint8Array.from(await input().png().toBuffer());
    const blob = new Blob([png], { type: "image/png" });
    expect(
      await verifyOutput(blob, { width: 12, height: 9 }, "image/png"),
    ).toEqual({ format: "image/png", width: 12, height: 9, bytes: blob.size });
    await expect(verifyOutput(blob, target, "image/png")).rejects.toThrow(
      "unexpected",
    );
    await expect(verifyOutput(blob, target, "image/webp")).rejects.toThrow(
      "could not encode",
    );
    await expect(
      verifyOutput(
        new Blob([png], { type: "image/jpeg" }),
        { width: 12, height: 9 },
        "image/jpeg",
      ),
    ).rejects.toThrow("unexpected");
  });
});
describe("maximum encoded size", () => {
  it("finds a candidate below the measured byte target", async () => {
    const blob = await encodeWithinTarget(
      async (q) => new Blob([new Uint8Array(100 + Math.floor(q * 1000))]),
      0.9,
      605,
      false,
    );
    expect(blob.size).toBeLessThanOrEqual(605);
    expect(blob.size).toBeGreaterThan(590);
  });
  it("returns the smallest attempt when a target is unreachable", async () => {
    const blob = await encodeWithinTarget(
      async (q) => new Blob([new Uint8Array(100 + Math.floor(q * 1000))]),
      0.9,
      50,
      false,
    );
    expect(blob.size).toBe(110);
  });
  it("keeps lossless data intact", async () => {
    const blob = await encodeWithinTarget(
      async () => new Blob(["PNG"]),
      0.9,
      1,
      true,
    );
    expect(blob.size).toBe(3);
  });
});
