import pica from "pica";
import {
  geometry,
  limits,
  validSize,
  type Format,
  type Method,
  type Size,
} from "./geometry";
import { encodeWithinTarget } from "./encoding";
import { verifyOutput } from "./image-header";
export type Job = {
  source: Size;
  target: Size;
  method: Method;
  position: { x: number; y: number };
  format: Format;
  background: string;
  quality: number;
  maxBytes?: number;
};
type Canvas = HTMLCanvasElement | OffscreenCanvas;
function context(canvas: Canvas) {
  const ctx = canvas.getContext("2d") as
    CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx)
    throw new Error(
      "The browser could not allocate image memory. Try a smaller size.",
    );
  return ctx;
}
function encode(canvas: Canvas, format: Format, quality: number) {
  if ("convertToBlob" in canvas)
    return canvas.convertToBlob({ type: format, quality });
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(
              new Error(
                "The browser could not encode the image. Try a smaller size or another format.",
              ),
            ),
      format,
      quality,
    ),
  );
}
export async function processImage(
  image: CanvasImageSource,
  job: Job,
  createCanvas: (width: number, height: number) => Canvas,
) {
  if (!validSize(job.target))
    throw new Error(
      "Enter whole pixel dimensions within 8,192 pixels per side and 24 megapixels.",
    );
  const plan = geometry(job.source, job.target, job.method, job.position);
  const { output, draw, sw, sh, sx, sy, dx, dy } = plan;
  const estimate =
    4 *
    (job.source.width * job.source.height +
      2 * Math.ceil(sw) * Math.ceil(sh) +
      draw.width * draw.height +
      output.width * output.height);
  if (estimate > limits.memory)
    throw new Error(
      "This combination uses too much image memory. Try a smaller image or output size.",
    );
  const buffers: Canvas[] = [];
  const allocate = (width: number, height: number) => {
    const canvas = createCanvas(width, height);
    buffers.push(canvas);
    return canvas;
  };
  try {
    const source = allocate(Math.ceil(sw), Math.ceil(sh));
    const resampled = allocate(draw.width, draw.height);
    const result = allocate(output.width, output.height);
    const input = context(source);
    input.imageSmoothingQuality = "high";
    input.drawImage(image, sx, sy, sw, sh, 0, 0, source.width, source.height);
    const resizer = pica({ features: ["js", "wasm"] });
    await resizer.resize(source, resampled, { filter: "mks2013" });
    const ctx = context(result);
    if (job.background !== "transparent" || job.format === "image/jpeg") {
      ctx.fillStyle =
        job.background === "transparent" ? "#ffffff" : job.background;
      ctx.fillRect(0, 0, output.width, output.height);
    }
    ctx.drawImage(resampled, dx, dy);
    const blob = await encodeWithinTarget(
      (quality) => encode(result, job.format, quality),
      job.quality,
      job.maxBytes,
      job.format === "image/png",
    );
    const actual = await verifyOutput(blob, output, job.format);
    return {
      blob,
      actual,
      withinTarget: job.maxBytes === undefined || actual.bytes <= job.maxBytes,
    };
  } finally {
    for (const canvas of buffers) {
      canvas.width = 1;
      canvas.height = 1;
    }
  }
}
export type Output = Awaited<ReturnType<typeof processImage>>;
