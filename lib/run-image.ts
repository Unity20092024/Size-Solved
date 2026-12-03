import type { Job, Output } from "./processing";
export async function runImage(
  blob: Blob,
  image: HTMLImageElement,
  job: Job,
  signal: AbortSignal,
): Promise<Output> {
  signal.throwIfAborted();
  if (
    typeof Worker !== "undefined" &&
    typeof OffscreenCanvas !== "undefined" &&
    typeof createImageBitmap !== "undefined"
  ) {
    let worker: Worker | undefined;
    let stop: (() => void) | undefined;
    try {
      worker = new Worker("/worker/image-processing.js");
      const result = await new Promise<Output | undefined>(
        (resolve, reject) => {
          stop = () => reject(signal.reason);
          signal.addEventListener("abort", stop, { once: true });
          worker!.onmessage = ({ data }) => resolve(data.result);
          worker!.onmessageerror = () => resolve(undefined);
          worker!.onerror = () => resolve(undefined);
          worker!.postMessage({ blob, job });
        },
      );
      if (result) return result;
    } catch {
      signal.throwIfAborted();
    } finally {
      worker?.terminate();
      if (stop) signal.removeEventListener("abort", stop);
    }
  }
  signal.throwIfAborted();
  const { processImage } = await import("./processing");
  return processImage(image, job, (width, height) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  });
}
