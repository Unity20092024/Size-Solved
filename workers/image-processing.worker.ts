import { processImage, type Job } from "../lib/processing";
self.onmessage = async ({ data }: MessageEvent<{ blob: Blob; job: Job }>) => {
  let bitmap: ImageBitmap | undefined;
  try {
    if (
      typeof OffscreenCanvas === "undefined" ||
      typeof createImageBitmap === "undefined"
    ) {
      self.postMessage({ fallback: true });
      return;
    }
    bitmap = await createImageBitmap(data.blob, {
      imageOrientation: "from-image",
    });
    if (
      bitmap.width !== data.job.source.width ||
      bitmap.height !== data.job.source.height
    ) {
      self.postMessage({ fallback: true });
      return;
    }
    const result = await processImage(
      bitmap,
      data.job,
      (width, height) => new OffscreenCanvas(width, height),
    );
    self.postMessage({ result });
  } catch {
    self.postMessage({ fallback: true });
  } finally {
    bitmap?.close();
  }
};
