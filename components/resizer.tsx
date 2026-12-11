"use client";
import { downloadDiagnostics } from "../lib/config";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type MouseEvent,
} from "react";
import {
  ArrowDownToLine,
  Check,
  ChevronDown,
  CircleAlert,
  Crop,
  Expand,
  FileImage,
  ImagePlus,
  LockKeyhole,
  Maximize2,
  Minimize2,
  RotateCcw,
  Share2,
  ShieldCheck,
  UnlockKeyhole,
  Upload,
  X,
} from "lucide-react";
import {
  dimensions,
  formats,
  geometry,
  presets,
  proportional,
  readableBytes,
  targetBytes,
  validSize,
  fileName,
  type Format,
  type Method,
  type Size,
} from "../lib/geometry";
import { readInput } from "../lib/image-header";
import type { Job, Output } from "../lib/processing";
import { track } from "./optional-services";
import { Label } from "./ui/label";
import { AdSlot } from "./optional-services";

const methods = [
  {
    value: "pad",
    name: "Pad",
    description: "Keep the whole image. Fill extra space.",
    icon: Maximize2,
  },
  {
    value: "crop",
    name: "Crop",
    description: "Fill the canvas. Trim the edges.",
    icon: Crop,
  },
  {
    value: "fit",
    name: "Fit",
    description: "Stay inside the bounds. Keep proportions.",
    icon: Minimize2,
  },
  {
    value: "stretch",
    name: "Stretch",
    description: "Fill exactly. Proportions can change.",
    icon: Expand,
  },
] as const;
type Original = {
  file: File;
  blob: Blob;
  image: HTMLImageElement;
  url: string;
  size: Size;
  format: Format;
};
type Result = Output & {
  url: string;
  name: string;
  id: string;
  target: Size;
  shareFile?: File;
};

function releaseResultUrl(url: string, keepUntil: number) {
  const remaining = keepUntil - Date.now();
  if (remaining > 0)
    window.setTimeout(() => URL.revokeObjectURL(url), remaining);
  else URL.revokeObjectURL(url);
}

function Preview({
  url,
  title,
  meta,
}: {
  url: string;
  title: string;
  meta: string;
}) {
  return (
    <figure className="preview">
      <div className="preview-surface">
        {/* Local blob URLs do not use Next image optimization. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={title} />
      </div>
      <figcaption>
        <strong>{title}</strong>
        <span>{meta}</span>
      </figcaption>
    </figure>
  );
}

function DimInput({
  id,
  value,
  onChange,
}: {
  id: "width" | "height";
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="dimension">
      <Label htmlFor={id}>{id === "width" ? "Width" : "Height"}</Label>
      <div className="number-field">
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          required
        />
        <span>px</span>
      </div>
    </div>
  );
}

export function Resizer({ initial }: { initial?: Size }) {
  const [image, setImage] = useState<Original>();
  const [result, setResult] = useState<Result>();
  const [width, setWidth] = useState(initial ? String(initial.width) : "");
  const [height, setHeight] = useState(initial ? String(initial.height) : "");
  const [locked, setLocked] = useState(false);
  const [method, setMethod] = useState<Method>("pad");
  const [format, setFormat] = useState<Format>("image/png");
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const [background, setBackground] = useState("transparent");
  const [color, setColor] = useState("#ffffff");
  const [quality, setQuality] = useState(92);
  const [maximum, setMaximum] = useState("");
  const [unit, setUnit] = useState<"KB" | "MB">("KB");
  const [phase, setPhase] = useState<"idle" | "opening" | "resizing">("idle");
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [downloadMessage, setDownloadMessage] = useState("");
  const downloadCount = useRef(0);
  const [downloadContext, setDownloadContext] = useState<string>();
  const keepResultUntil = useRef(0);
  const picker = useRef<HTMLInputElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const active = useRef<AbortController | null>(null);
  const urls = useRef<{ image?: string; result?: string }>({});
  const dragCount = useRef(0);
  const desired = {
    width: /^\d+$/.test(width) ? Number(width) : NaN,
    height: /^\d+$/.test(height) ? Number(height) : NaN,
  };
  const planned =
    image && validSize(desired)
      ? geometry(image.size, desired, method, position)
      : undefined;

  useEffect(() => {
    const currentUrls = urls.current;
    return () => {
      active.current?.abort();
      if (currentUrls.image) URL.revokeObjectURL(currentUrls.image);
      if (currentUrls.result)
        releaseResultUrl(currentUrls.result, keepResultUntil.current);
    };
  }, []);
  useEffect(() => {
    if (result) resultHeading.current?.focus();
  }, [result]);

  function downloadImage(event: MouseEvent<HTMLAnchorElement>, result: Result) {
    if (active.current || urls.current.result !== result.url) {
      event.preventDefault();
      return;
    }
    const attempt = ++downloadCount.current;
    if (downloadDiagnostics) {
      const context = window.top === window.self ? "top-level" : "embedded";
      const activation = navigator.userActivation?.isActive ?? "unavailable";
      setDownloadContext(
        `Attempt ${attempt} · Context ${context} · Activation at tap ${activation}`,
      );
    }
    keepResultUntil.current = Date.now() + 60_000;
    setDownloadMessage(
      `Download requested for ${result.name}. Check your browser’s Downloads or Files.`,
    );
    track("image_download_requested");
  }

  async function shareImage(result: Result) {
    if (
      active.current ||
      urls.current.result !== result.url ||
      !result.shareFile
    )
      return;
    try {
      await navigator.share({ files: [result.shareFile] });
    } catch (error) {
      if (
        !(error instanceof DOMException && error.name === "AbortError") &&
        urls.current.result === result.url
      )
        setDownloadMessage(
          "Sharing was unavailable. Open the image to save it.",
        );
    }
  }

  function clearResult() {
    setDownloadMessage("");
    if (urls.current.result)
      releaseResultUrl(urls.current.result, keepResultUntil.current);
    delete urls.current.result;
    keepResultUntil.current = 0;
    downloadCount.current = 0;
    setDownloadContext(undefined);
    setResult(undefined);
  }
  function reset() {
    if (urls.current.image) URL.revokeObjectURL(urls.current.image);
    delete urls.current.image;
    clearResult();
    setImage(undefined);
    setWidth(initial ? String(initial.width) : "");
    setHeight(initial ? String(initial.height) : "");
    setLocked(false);
    setMethod("pad");
    setFormat("image/png");
    setPosition({ x: 50, y: 50 });
    setBackground("transparent");
    setColor("#ffffff");
    setQuality(92);
    setMaximum("");
    setUnit("KB");
    setError("");
    setNotice("");
    requestAnimationFrame(() =>
      document.getElementById("select-image")?.focus(),
    );
  }
  function changeDimension(key: "width" | "height", value: string) {
    clearResult();
    if (key === "width") setWidth(value);
    else setHeight(value);
    if (locked && image && /^\d+$/.test(value) && Number(value) > 0) {
      if (key === "width")
        setHeight(
          String(
            proportional(Number(value), image.size.height / image.size.width),
          ),
        );
      else
        setWidth(
          String(
            proportional(Number(value), image.size.width / image.size.height),
          ),
        );
    }
  }
  function selectPreset(size: Size) {
    setWidth(String(size.width));
    setHeight(String(size.height));
    setLocked(false);
    setNotice(dimensions(size) + " px selected.");
    clearResult();
    track("preset_selected");
  }
  async function open(file: File | undefined) {
    if (!file || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setPhase("opening");
    clearResult();
    setError("");
    setNotice("");
    let url: string | undefined;
    try {
      const { header, blob } = await readInput(file);
      controller.signal.throwIfAborted();
      url = URL.createObjectURL(blob);
      const decoded = new Image();
      decoded.src = url;
      try {
        await decoded.decode();
      } catch {
        throw new Error(
          "We couldn’t open this image. Try a fresh copy or another supported format.",
        );
      }
      controller.signal.throwIfAborted();
      const size = {
        width: decoded.naturalWidth,
        height: decoded.naturalHeight,
      };
      if (!validSize(size))
        throw new Error("This image is too large to process safely.");
      if (urls.current.image) URL.revokeObjectURL(urls.current.image);
      urls.current.image = url;
      setImage({
        file,
        blob,
        image: decoded,
        url,
        size,
        format: header.format,
      });
      url = undefined;
      if (!width || !height) {
        setWidth(String(size.width));
        setHeight(String(size.height));
      }
      setLocked(false);
      setFormat(header.format);
      setNotice("Image ready. Choose your dimensions.");
      track("image_selected");
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error ? e.message : "We couldn’t open this image.",
        );
    } finally {
      if (url) URL.revokeObjectURL(url);
      active.current = null;
      setPhase("idle");
    }
  }
  function drop(event: DragEvent) {
    event.preventDefault();
    dragCount.current = 0;
    setDragging(false);
    if (event.dataTransfer.files.length > 1) {
      setError("Drop one image at a time.");
      return;
    }
    void open(event.dataTransfer.files[0]);
  }
  async function resize(event: FormEvent) {
    event.preventDefault();
    if (!image || active.current) return;
    setError("");
    setNotice("");
    if (!planned) {
      setError(
        "Enter whole pixel dimensions from 1 to 8,192, up to 24 megapixels total.",
      );
      return;
    }
    let maxBytes: number | undefined;
    try {
      maxBytes = targetBytes(maximum, unit);
    } catch (e) {
      setError((e as Error).message);
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    const job: Job = {
      source: image.size,
      target: desired,
      method,
      format,
      position,
      quality: quality / 100,
      maxBytes,
      background: background === "custom" ? color : background,
    };
    setPhase("resizing");
    clearResult();
    track("image_resize_started");
    if (maxBytes !== undefined) track("file_size_target_used");
    try {
      const { runImage } = await import("../lib/run-image");
      const output = await runImage(
        image.blob,
        image.image,
        job,
        controller.signal,
      );
      controller.signal.throwIfAborted();
      const id = crypto.getRandomValues(new Uint32Array(2)).join("-");
      const name = fileName(
        image.file.name,
        output.actual,
        output.actual.format,
      ).replace(/\.([^.]+)$/, "-" + id + ".$1");
      let shareFile: File | undefined;
      if (
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function"
      ) {
        try {
          const file = new File([output.blob], name, {
            type: output.blob.type,
          });
          if (navigator.canShare({ files: [file] })) shareFile = file;
        } catch {
          // Some browsers expose sharing APIs without access to file sharing in this context.
        }
      }
      const url = URL.createObjectURL(output.blob);
      urls.current.result = url;
      setResult({ ...output, url, name, id, target: job.target, shareFile });
      track(
        output.withinTarget ? "image_resize_completed" : "image_resize_failed",
      );
    } catch (e) {
      if (controller.signal.aborted)
        setNotice("Resize cancelled. Your settings are still available.");
      else {
        setError(
          e instanceof Error &&
            !(e instanceof DOMException) &&
            /^(The browser|This browser|This combination|Enter)/.test(e.message)
            ? e.message
            : "We couldn’t resize this image. Try a smaller output or another format.",
        );
        track("image_resize_failed");
      }
    } finally {
      active.current = null;
      setPhase("idle");
    }
  }
  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    void open(file);
  };
  const busy = phase !== "idle";
  return (
    <section
      id="resizer"
      className="workspace"
      aria-labelledby="workspace-title"
    >
      <header className="workspace-head">
        <div className="workspace-icon">
          <ImagePlus size={21} />
        </div>
        <div>
          <h2 id="workspace-title">Image Resizer</h2>
          <p>Resize, crop or fit an image to your dimensions.</p>
        </div>
        <span className="workspace-local">
          <ShieldCheck size={16} /> On-device processing
        </span>
      </header>
      <input
        ref={picker}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        aria-label="Choose image file"
        hidden
        onChange={onFile}
      />
      {!image ? (
        <div
          className={"upload-zone" + (dragging ? " dragging" : "")}
          onDragEnter={(e) => {
            e.preventDefault();
            dragCount.current++;
            setDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
          }}
          onDragLeave={() => {
            if (--dragCount.current <= 0) setDragging(false);
          }}
          onDrop={drop}
        >
          <div className="upload-art" aria-hidden="true">
            <span className="art-plus">+</span>
            <span className="art-ring" />
            <div className="art-back" />
            <div className="art-front">
              <Upload size={29} strokeWidth={1.8} />
            </div>
            <span className="art-dot" />
          </div>
          <h3>Drop your image here</h3>
          <p>or choose an image from your device</p>
          <button
            id="select-image"
            type="button"
            className="button lavender"
            disabled={busy}
            onClick={() => picker.current?.click()}
          >
            <ImagePlus size={19} /> Select Image
          </button>
          <span className="accepted">
            <FileImage size={15} /> JPG, PNG or WebP{" "}
            <span className="separator" /> Up to 25 MiB
          </span>
        </div>
      ) : (
        <form onSubmit={resize} noValidate>
          <fieldset className="editor" disabled={busy}>
            <legend className="sr-only">Image resize settings</legend>
            <div className="editor-preview">
              <Preview
                title="Original image"
                url={image.url}
                meta={
                  dimensions(image.size) +
                  " px · " +
                  formats[image.format] +
                  " · " +
                  readableBytes(image.file.size)
                }
              />
              <div className="editor-links">
                <button
                  type="button"
                  className="text-button"
                  onClick={() => picker.current?.click()}
                >
                  <ImagePlus size={16} /> Replace image
                </button>
                <button type="button" className="text-button" onClick={reset}>
                  <RotateCcw size={16} /> Start over
                </button>
              </div>
              {method === "crop" && planned && (
                <div className="crop-settings">
                  <p className="field-title">Crop preview</p>
                  <div
                    className="crop-frame"
                    style={{
                      aspectRatio: desired.width / desired.height,
                      maxWidth:
                        "min(100%, " +
                        (260 * desired.width) / desired.height +
                        "px)",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      alt="Live crop preview"
                      src={image.url}
                      style={{
                        objectPosition: position.x + "% " + position.y + "%",
                      }}
                    />
                  </div>
                  <Label htmlFor="crop-x">Horizontal position</Label>
                  <input
                    id="crop-x"
                    type="range"
                    min="0"
                    max="100"
                    value={position.x}
                    onChange={(e) => {
                      clearResult();
                      setPosition({ ...position, x: +e.target.value });
                    }}
                  />
                  <Label htmlFor="crop-y">Vertical position</Label>
                  <input
                    id="crop-y"
                    type="range"
                    min="0"
                    max="100"
                    value={position.y}
                    onChange={(e) => {
                      clearResult();
                      setPosition({ ...position, y: +e.target.value });
                    }}
                  />
                </div>
              )}
            </div>
            <div className="editor-settings">
              <div className="field-heading">
                <h3>Dimensions</h3>
                <button
                  type="button"
                  className="text-button lock"
                  aria-pressed={locked}
                  onClick={() => {
                    setLocked(!locked);
                    if (!locked) {
                      const basis = Number(width) || image.size.width;
                      setWidth(String(basis));
                      setHeight(
                        String(
                          proportional(
                            basis,
                            image.size.height / image.size.width,
                          ),
                        ),
                      );
                      clearResult();
                    }
                  }}
                >
                  {locked ? (
                    <LockKeyhole size={16} />
                  ) : (
                    <UnlockKeyhole size={16} />
                  )}{" "}
                  Lock ratio
                </button>
              </div>
              <div className="dimensions">
                <DimInput
                  id="width"
                  value={width}
                  onChange={(v) => changeDimension("width", v)}
                />
                <span aria-hidden="true">×</span>
                <DimInput
                  id="height"
                  value={height}
                  onChange={(v) => changeDimension("height", v)}
                />
              </div>
              <Label className="sr-only" htmlFor="preset">
                Popular size preset
              </Label>
              <select
                id="preset"
                className="control"
                value={
                  presets.some(
                    (p) =>
                      p.width === desired.width && p.height === desired.height,
                  )
                    ? desired.width + "x" + desired.height
                    : ""
                }
                onChange={(e) => {
                  const match = presets.find(
                    (p) => p.width + "x" + p.height === e.target.value,
                  );
                  if (match) selectPreset(match);
                }}
              >
                <option value="">Popular size presets</option>
                {presets.map((p) => (
                  <option key={dimensions(p)} value={p.width + "x" + p.height}>
                    {dimensions(p)} px
                  </option>
                ))}
              </select>
              <fieldset className="methods">
                <legend>Resize method</legend>
                <div className="method-grid">
                  {methods.map(({ value, name, description, icon: Icon }) => (
                    <label className="method" key={value}>
                      <input
                        type="radio"
                        name="method"
                        value={value}
                        checked={value === method}
                        onChange={() => {
                          clearResult();
                          setMethod(value);
                        }}
                      />
                      <Icon size={17} />
                      <strong>{name}</strong>
                      <span>{description}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {planned && (
                <p className="output-size">
                  Expected output{" "}
                  <strong>{dimensions(planned.output)} px</strong>
                  {method === "fit" &&
                    (planned.output.width !== desired.width ||
                      planned.output.height !== desired.height) && (
                      <span> · Fit stays inside your bounds</span>
                    )}
                </p>
              )}
              <Label htmlFor="format">Output format</Label>
              <select
                id="format"
                className="control"
                value={format}
                onChange={(e) => {
                  clearResult();
                  setFormat(e.target.value as Format);
                  track("output_format_selected");
                }}
              >
                {Object.entries(formats).map(([mime, label]) => (
                  <option key={mime} value={mime}>
                    {label}
                  </option>
                ))}
              </select>
              {(method === "pad" || format === "image/jpeg") && (
                <div className="background">
                  <Label htmlFor="background">Background</Label>
                  <select
                    className="control"
                    id="background"
                    value={
                      format === "image/jpeg" && background === "transparent"
                        ? "#ffffff"
                        : background
                    }
                    onChange={(e) => {
                      clearResult();
                      setBackground(e.target.value);
                    }}
                  >
                    {format !== "image/jpeg" && (
                      <option value="transparent">Transparent</option>
                    )}
                    <option value="#ffffff">White</option>
                    <option value="#000000">Black</option>
                    <option value="custom">Custom color</option>
                  </select>
                  {background === "custom" && (
                    <>
                      <Label htmlFor="custom-color">
                        Custom background color
                      </Label>
                      <input
                        id="custom-color"
                        type="color"
                        value={color}
                        onChange={(e) => {
                          clearResult();
                          setColor(e.target.value);
                        }}
                      />
                    </>
                  )}
                  {format === "image/jpeg" && (
                    <p className="hint">
                      JPG fills transparent areas with this color.
                    </p>
                  )}
                </div>
              )}
              <details className="advanced">
                <summary>Advanced settings</summary>
                <div>
                  <Label htmlFor="maximum">
                    Maximum file size <span className="hint">(optional)</span>
                  </Label>
                  <div className="target">
                    <input
                      className="control"
                      id="maximum"
                      aria-describedby="size-units"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      placeholder="e.g. 250"
                      value={maximum}
                      onChange={(e) => {
                        clearResult();
                        setMaximum(e.target.value);
                      }}
                    />
                    <Label className="sr-only" htmlFor="unit">
                      File size unit
                    </Label>
                    <select
                      className="control"
                      id="unit"
                      value={unit}
                      onChange={(e) => {
                        clearResult();
                        setUnit(e.target.value as "KB" | "MB");
                      }}
                    >
                      <option>KB</option>
                      <option>MB</option>
                    </select>
                  </div>
                  <p id="size-units" className="hint">
                    1 KB = 1,000 bytes. 1 MB = 1,000,000 bytes.
                  </p>
                  <p className="hint">
                    {format === "image/png"
                      ? "PNG is lossless. If it exceeds the target, try JPG or WebP."
                      : "We adjust encoding quality when needed to fit the target while preserving dimensions."}
                  </p>
                  {format !== "image/png" && (
                    <>
                      <Label htmlFor="quality">
                        Quality <strong>{quality}%</strong>
                      </Label>
                      <input
                        id="quality"
                        type="range"
                        min="1"
                        max="100"
                        value={quality}
                        onChange={(e) => {
                          clearResult();
                          setQuality(+e.target.value);
                        }}
                      />
                    </>
                  )}
                </div>
              </details>
              <button className="button lavender run-button" type="submit">
                <Maximize2 size={19} /> Resize Image
              </button>
            </div>
          </fieldset>
        </form>
      )}
      {error && (
        <p className="message error" role="alert">
          <CircleAlert size={19} />
          {error}
        </p>
      )}
      <div
        role="status"
        className={busy || notice ? "message status" : "sr-only"}
      >
        {phase === "opening"
          ? "Opening image…"
          : phase === "resizing"
            ? "Resizing your image…"
            : notice}
      </div>
      {phase === "resizing" && (
        <button
          type="button"
          className="text-button cancel"
          onClick={() => active.current?.abort()}
        >
          <X size={16} /> Cancel resize
        </button>
      )}
      {image && result && (
        <section className="result" aria-labelledby="result-title">
          <h3 id="result-title" ref={resultHeading} tabIndex={-1}>
            {result.withinTarget ? (
              <Check size={23} />
            ) : (
              <CircleAlert size={23} />
            )}{" "}
            {result.withinTarget
              ? "Your image is ready"
              : "File size target could not be met"}
          </h3>
          {!result.withinTarget && (
            <p className="message warning">
              Download the smallest result generated, or change the format,
              quality or dimensions and try again.
            </p>
          )}
          <div className="result-grid">
            <Preview
              title="Original"
              url={image.url}
              meta={
                dimensions(image.size) +
                " px · " +
                formats[image.format] +
                " · " +
                readableBytes(image.file.size)
              }
            />
            <Preview
              title="Resized"
              url={result.url}
              meta={
                dimensions(result.actual) +
                " px · " +
                formats[result.actual.format] +
                " · " +
                readableBytes(result.actual.bytes)
              }
            />
          </div>
          <div className="result-actions">
            <a
              key={result.id}
              className="button lavender result-download"
              href={result.url}
              download={result.name}
              onClick={(event) => downloadImage(event, result)}
            >
              <ArrowDownToLine size={19} /> Download Image
            </a>
            <div className="result-save">
              <p className="result-save-question">
                Having trouble downloading?
              </p>
              <div className="result-save-link">
                <svg
                  viewBox="0 0 58 42"
                  aria-hidden="true"
                  focusable="false"
                  className="result-save-arrow"
                >
                  <path
                    d="M8 5C2 19 7 31 22 33c9 2 20-2 29-10M39 21l13 1-5 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="m16 4 1 8m-5-4 9-1"
                    fill="none"
                    stroke="currentColor"
                    opacity=".55"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
                <a
                  className="button result-save-button"
                  href={result.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-describedby="result-save-instructions"
                  onClick={(event) => {
                    if (active.current || urls.current.result !== result.url) {
                      event.preventDefault();
                      return;
                    }
                    keepResultUntil.current = Date.now() + 60_000;
                  }}
                >
                  <FileImage size={19} /> Open &amp; Save Image
                </a>
              </div>
              <p
                id="result-save-instructions"
                className="result-save-instructions"
              >
                Open your image, press and hold, then choose Save or Download.
              </p>
              <details className="result-save-help">
                <summary>
                  Need more help saving?{" "}
                  <ChevronDown size={17} aria-hidden="true" />
                </summary>
                <dl>
                  <dt>Android</dt>
                  <dd>
                    In Chrome, check Downloads or the Downloads folder in Files.
                    In the opened image, press and hold and choose Download
                    image if offered.
                  </dd>
                  <dt>iPhone and iPad</dt>
                  <dd>
                    Check Files → Downloads or your configured Safari download
                    location. In the opened image, press and hold and choose
                    Save to Photos or a save option if offered.
                  </dd>
                  <dt>Desktop</dt>
                  <dd>
                    Check your browser’s Downloads list or configured download
                    folder. Right-click the opened image and choose Save image
                    as.
                  </dd>
                </dl>
                <p>
                  If the image doesn’t open, press and hold the resized preview
                  above, or right-click it on desktop, to use your browser’s
                  save menu.
                </p>
              </details>
            </div>
            {result.shareFile && (
              <button
                type="button"
                className="button result-share"
                onClick={() => void shareImage(result)}
              >
                <Share2 size={18} /> Share Image
              </button>
            )}
            <button
              type="button"
              className="button result-reset"
              onClick={reset}
            >
              <RotateCcw size={18} /> Resize Another Image
            </button>
            {result.actual.bytes < image.file.size && (
              <span className="result-reduction">
                {((1 - result.actual.bytes / image.file.size) * 100).toFixed(1)}
                % smaller
              </span>
            )}
          </div>
          <p
            className="hint wrap-anywhere"
            role="status"
            aria-label="Download status"
          >
            {downloadMessage}
          </p>
          {downloadDiagnostics && (
            <details className="advanced">
              <summary>Download diagnostics (private preview)</summary>
              <p className="hint wrap-anywhere">
                Original {dimensions(image.size)} px · Requested{" "}
                {dimensions(result.target)} px · Decoded output{" "}
                {dimensions(result.actual)} px · {result.actual.bytes} bytes ·{" "}
                {result.actual.format}
                <br />
                Result ID {result.id} · Base filename {result.name}
                <br />
                {downloadContext ?? "No download attempts yet"}
              </p>
            </details>
          )}
        </section>
      )}
      {result && <AdSlot slot="result" />}
      <div className="workspace-foot">
        <LockKeyhole size={15} /> Your image stays on this device.
      </div>
    </section>
  );
}
