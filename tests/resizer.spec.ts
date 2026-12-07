import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import sharp from "sharp";
import { mkdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { sizePages } from "../lib/content";
const screenshotDir = process.env.SIZE_SCREENSHOTS;
const imageInput = (page: Page) => page.locator('input[type="file"]');
const widthField = (page: Page) => page.getByLabel("Width", { exact: true });
const heightField = (page: Page) => page.getByLabel("Height", { exact: true });
function input(name: string, mimeType: string, buffer: Buffer) {
  return { name, mimeType, buffer };
}
async function fixture(
  options: {
    format?: "png" | "jpeg" | "webp";
    width?: number;
    height?: number;
    orientation?: number;
  } = {},
) {
  const { format = "png", width = 240, height = 120, orientation } = options;
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      data[offset] = Math.round((x / width) * 200) + 20;
      data[offset + 1] = Math.round((y / height) * 130) + 25;
      data[offset + 2] = 150;
      data[offset + 3] = x < width / 6 ? 0 : 255;
    }
  const image = sharp(data, { raw: { width, height, channels: 4 } });
  if (orientation) image.withMetadata({ orientation });
  return input(
    "fixture." + format,
    "image/" + format,
    await image.toFormat(format).toBuffer(),
  );
}
async function upload(page: Page, options?: Parameters<typeof fixture>[0]) {
  await imageInput(page).setInputFiles(await fixture(options));
  await expect(
    page.getByRole("button", { name: "Replace image" }),
  ).toBeVisible();
}
async function setSize(page: Page, width: number, height: number) {
  await widthField(page).fill(String(width));
  await heightField(page).fill(String(height));
}
async function download(
  page: Page,
  expected: { width: number; height: number; format: string },
  metTarget = true,
) {
  await page.getByRole("button", { name: "Resize Image", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: metTarget
        ? "Your image is ready"
        : "File size target could not be met",
    }),
  ).toBeVisible({ timeout: 15_000 });
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Download Image" }).click(),
  ]);
  const path = await file.path();
  const metadata = await sharp(path).metadata();
  expect(metadata).toMatchObject(expected);
  const extension = expected.format === "jpeg" ? "jpg" : expected.format;
  expect(file.suggestedFilename()).toMatch(
    new RegExp(
      "^fixture-" +
        expected.width +
        "x" +
        expected.height +
        "-[0-9]+-[0-9]+\\." +
        extension +
        "$",
    ),
  );
  return path;
}
test("uploads, verifies and downloads exact-size transparent PNG with no image traffic", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        if (String(url).endsWith("/worker/image-processing.js")) {
          this.addEventListener("message", (event) => {
            document.documentElement.dataset.workerResult = event.data.result
              ? "verified"
              : "fallback";
          });
        }
      }
    };
  });
  const remote: string[] = [];
  page.on("request", (req) => {
    if (
      (!req.url().startsWith("http://127.0.0.1:4173/") &&
        !req.url().startsWith("blob:")) ||
      !["GET", "HEAD"].includes(req.method())
    )
      remote.push(req.url());
  });
  await page.goto("/");
  await upload(page);
  await expect(page.getByText(/240 × 120 px · PNG/)).toBeVisible();
  await setSize(page, 100, 100);
  const path = await download(page, { width: 100, height: 100, format: "png" });
  const bytes = await sharp(path).ensureAlpha().raw().toBuffer();
  expect(bytes[3]).toBe(0);
  expect(bytes[(50 * 100 + 50) * 4 + 3]).toBe(255);
  expect(remote).toEqual([]);
  if (
    await page.evaluate(
      () =>
        typeof OffscreenCanvas !== "undefined" &&
        typeof createImageBitmap !== "undefined",
    )
  ) {
    await expect(page.locator("html")).toHaveAttribute(
      "data-worker-result",
      "verified",
    );
  }
});
test("honors JPEG EXIF orientation and proportional Fit", async ({ page }) => {
  await page.goto("/");
  await upload(page, { format: "jpeg", orientation: 6 });
  await expect(page.getByText(/120 × 240 px · JPG/)).toBeVisible();
  await setSize(page, 512, 512);
  await page.getByRole("radio", { name: /Fit Stay/ }).check();
  await expect(page.getByText(/Expected output/)).toContainText("256 × 512");
  const path = await download(page, {
    width: 256,
    height: 512,
    format: "jpeg",
  });
  const { data, info } = await sharp(path)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const red = (y: number) => data[(y * info.width + 128) * info.channels];
  expect(red(450)).toBeGreaterThan(red(80) + 90);
});
test("preselects a banner, crops with a focal position and recovers from invalid dimensions", async ({
  page,
}) => {
  await page.goto("/resize-image-to-1024x500/");
  await upload(page, { format: "webp", height: 240 });
  await expect(widthField(page)).toHaveValue("1024");
  await expect(heightField(page)).toHaveValue("500");
  await page.getByLabel("Output format").selectOption("image/jpeg");
  await page.getByRole("radio", { name: /Crop Fill/ }).check();
  await expect(
    page.getByRole("img", { name: "Live crop preview" }),
  ).toBeVisible();
  await page.getByLabel("Vertical position").fill("90");
  await widthField(page).fill("1.2");
  await page.getByRole("button", { name: "Resize Image", exact: true }).click();
  await expect(page.locator("#resizer").getByRole("alert")).toContainText(
    "whole pixel dimensions",
  );
  await widthField(page).fill("1024");
  await download(page, { width: 1024, height: 500, format: "jpeg" });
});
test("retains dimensions for impossible PNG size and verifies a reachable JPEG target", async ({
  page,
}) => {
  await page.goto("/");
  await upload(page, { width: 24, height: 1 });
  await setSize(page, 600, 600);
  await page.getByRole("radio", { name: /Stretch Fill/ }).check();
  await page.getByText("Advanced settings", { exact: true }).click();
  await page.getByLabel(/Maximum file size/).fill("0.001");
  await download(page, { width: 600, height: 600, format: "png" }, false);
  await page.getByLabel("Output format").selectOption("image/jpeg");
  await page.getByLabel(/Maximum file size/).fill("11");
  const path = await download(page, {
    width: 600,
    height: 600,
    format: "jpeg",
  });
  expect((await stat(path)).size).toBeLessThanOrEqual(11_000);
});
test("uses HTML canvas fallback and can reset or repeat processing", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "Worker", { value: undefined });
  });
  await page.goto("/");
  await upload(page, { width: 80, height: 120 });
  await page.getByRole("button", { name: "Lock ratio" }).click();
  await widthField(page).fill("300");
  await expect(heightField(page)).toHaveValue("450");
  await page.getByLabel("Popular size preset").selectOption("1080x1350");
  await download(page, { width: 1080, height: 1350, format: "png" });
  await page.getByLabel("Popular size preset").selectOption("1080x1920");
  await download(page, { width: 1080, height: 1920, format: "png" });
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(
    page.getByRole("button", { name: "Select Image" }),
  ).toBeFocused();
});
test("rejects corrupt and oversized files and supports WebP encoding or a clear browser limitation", async ({
  page,
}) => {
  await page.goto("/");
  await imageInput(page).setInputFiles(
    input("corrupt.png", "image/png", Buffer.from("broken-image")),
  );
  await expect(page.locator("#resizer").getByRole("alert")).toContainText(
    "Choose a valid JPG",
  );
  await imageInput(page).setInputFiles(
    input("oversized.jpg", "image/jpeg", Buffer.alloc(26 * 1024 * 1024)),
  );
  await expect(page.locator("#resizer").getByRole("alert")).toContainText(
    "25 MiB",
  );
  await upload(page);
  await setSize(page, 1920, 1080);
  await page.getByLabel("Output format").selectOption("image/webp");
  const supported = await page.evaluate(() =>
    document
      .createElement("canvas")
      .toDataURL("image/webp")
      .startsWith("data:image/webp"),
  );
  if (supported)
    await download(page, { width: 1920, height: 1080, format: "webp" });
  else {
    await page
      .getByRole("button", { name: "Resize Image", exact: true })
      .click();
    await expect(page.locator("#resizer").getByRole("alert")).toContainText(
      "could not encode",
    );
    await page.getByLabel("Output format").selectOption("image/png");
    await download(page, { width: 1920, height: 1080, format: "png" });
  }
});
test("opens a dropped image and cancels a pending job", async ({ page }) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      postMessage() {
        /* Hold the job pending for cancellation. */
      }
    };
  });
  await page.goto("/");
  const file = await fixture();
  const data = await page.evaluateHandle(
    ({ bytes, name, type }) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(bytes)], name, { type }));
      return transfer;
    },
    { bytes: [...file.buffer], name: file.name, type: file.mimeType },
  );
  await page
    .locator(".upload-zone")
    .dispatchEvent("drop", { dataTransfer: data });
  await expect(widthField(page)).toHaveValue("240");
  await page.getByRole("button", { name: "Resize Image", exact: true }).click();
  await page.getByRole("button", { name: "Cancel resize" }).click();
  await expect(page.getByRole("status")).toContainText("Resize cancelled");
  await expect(widthField(page)).toHaveValue("240");
});
test("static routes, SEO controls and self-hosted typography work", async ({
  page,
  request,
}) => {
  await expect((await request.get("/privacy/")).ok()).toBe(true);
  expect(await (await request.get("/robots.txt")).text()).toMatch(
    process.env.NEXT_PUBLIC_INDEXABLE === "true" ? /Allow: \// : /Disallow: \//,
  );
  await expect((await request.get("/sitemap.xml")).ok()).toBe(true);
  expect((await request.get("/does-not-exist/")).status()).toBe(404);
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() =>
      [...document.fonts]
        .filter((font) => font.status === "loaded")
        .map((font) => font.family),
    ),
  ).toEqual(
    expect.arrayContaining(["League Spartan Variable", "DM Sans Variable"]),
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /^https:\/\/[^/]+\/$/,
  );
  const adPreview = process.env.NEXT_PUBLIC_AD_PREVIEW_ENABLED === "true";
  expect(await page.getByLabel("Advertisement placement preview").count()).toBe(
    adPreview ? 3 : 0,
  );
  await expect(
    page.locator(
      'script[src*="googlesyndication"],script[src*="googletagmanager"]',
    ),
  ).toHaveCount(0);
});
test("checks keyboard navigation, accessibility and responsive overflow", async ({
  page,
  browserName,
}) => {
  await page.goto("/");
  for (const [width, height] of [
    [320, 640],
    [360, 800],
    [390, 844],
    [412, 915],
    [768, 1024],
    [1024, 768],
    [1440, 900],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.locator(".mobile-nav summary").click();
  await expect(
    page.getByRole("navigation", { name: "Mobile navigation" }),
  ).toBeVisible();
  await page.locator(".mobile-nav summary").click();
  if (browserName === "chromium") {
    const scan = () =>
      new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
    expect((await scan()).violations).toEqual([]);
    await upload(page);
    await expect(
      page.getByRole("button", { name: "Resize Image", exact: true }),
    ).toBeVisible();
    expect((await scan()).violations).toEqual([]);
  }
});
test("verifies all preset routes, unique metadata and initial editor dimensions", async ({
  page,
}) => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const preset of sizePages) {
    await page.goto("/" + preset.slug + "/");
    await expect(page.locator("h1")).toContainText(
      preset.width + " × " + preset.height,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://sizesolved.com/" + preset.slug + "/",
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, nofollow",
    );
    titles.add(await page.title());
    descriptions.add(
      (await page
        .locator('meta[name="description"]')
        .getAttribute("content")) ?? "",
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /\/brand\/social\.png$/,
    );
    await expect(page.locator("a.preset-card").first()).toBeVisible();
    await upload(page);
    await expect(widthField(page)).toHaveValue(String(preset.width));
    await expect(heightField(page)).toHaveValue(String(preset.height));
  }
  expect(titles.size).toBe(14);
  expect(descriptions.size).toBe(14);
});
test("resizes a phone-sized image after rapid edits and downloads it twice", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await upload(page, { format: "jpeg", width: 3024, height: 4032 });
  await expect(page.getByText(/3?024 × 4032 px · JPG/)).toBeVisible();
  for (const width of [108, 1081, 1080]) await setSize(page, width, 1350);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(320);
  await page.getByText("Advanced settings", { exact: true }).click();
  await page.getByLabel(/Maximum file size/).fill("100");
  const path = await download(page, {
    width: 1080,
    height: 1350,
    format: "jpeg",
  });
  expect((await stat(path)).size).toBeLessThanOrEqual(100_000);
  const [again] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Download Image" }).click(),
  ]);
  expect(await sharp(await again.path()).metadata()).toMatchObject({
    width: 1080,
    height: 1350,
    format: "jpeg",
  });
  await expect(page.locator(".ad-slot,.adsbygoogle")).toHaveCount(0);
});

test("downloads five copies and ten results across editor resets", async ({
  page,
}) => {
  test.setTimeout(100_000);
  await page.goto("/");
  await upload(page);
  await setSize(page, 800, 800);
  const first = await download(page, {
    width: 800,
    height: 800,
    format: "png",
  });
  const original = await readFile(first);
  const basename = (await page
    .getByRole("link", { name: "Download Image" })
    .getAttribute("download"))!.replace(/\.png$/, "");
  for (let copy = 2; copy <= 5; copy++) {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "Download Image" }).click(),
    ]);
    expect(file.suggestedFilename()).toBe(basename + ".png");
    expect(await readFile(await file.path())).toEqual(original);
  }
  await expect(
    page.getByRole("status", { name: "Download status" }),
  ).toContainText("Download requested");
  const fallback = page.getByRole("link", { name: "Open & Save Image" });
  expect(await fallback.getAttribute("href")).toMatch(/^blob:/);
  await expect(fallback).toHaveAttribute("target", "_blank");
  for (let index = 0; index < 9; index++) {
    if (index === 3) await upload(page);
    if (index === 5) {
      await page.getByRole("button", { name: "Resize Another Image" }).click();
      await expect(
        page.getByRole("button", { name: "Select Image" }),
      ).toBeFocused();
      await expect(
        page.getByRole("link", { name: "Download Image" }),
      ).toHaveCount(0);
      await upload(page);
    }
    if (index === 7) {
      await page.reload();
      await upload(page);
    }
    const width = index === 8 ? 1920 : 300 + index;
    const height = index === 8 ? 1080 : 250;
    await setSize(page, width, height);
    const path = await download(page, { width, height, format: "png" });
    const bytes = await readFile(path);
    expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(bytes.length).toBeGreaterThan(8);
  }
});

test("owner matrix saves the current verified blob for every resize", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => true });
    Object.defineProperty(navigator, "share", {
      value: async ({ files }: ShareData) => {
        const file = files?.[0];
        if (file)
          document.documentElement.dataset.sharedFile = [
            file.name,
            file.type,
            file.size,
          ].join("|");
      },
    });
  });
  await page.goto("/");
  await upload(page, { format: "jpeg", width: 1920, height: 1080 });
  await expect(page.getByText(/1920 × 1080 px · JPG/)).toBeVisible();
  const webp = await page.evaluate(() =>
    document
      .createElement("canvas")
      .toDataURL("image/webp")
      .startsWith("data:image/webp"),
  );
  const cases = [
    [100, 100, "pad", "jpeg", 100, 100],
    [800, 800, "pad", "png", 800, 800],
    [1080, 1350, "crop", "jpeg", 1080, 1350],
    [1920, 1080, "pad", "webp", 1920, 1080],
    [713, 419, "pad", "jpeg", 713, 419],
    [512, 512, "pad", "png", 512, 512],
    [800, 800, "crop", "jpeg", 800, 800],
    [1080, 1350, "pad", "webp", 1080, 1350],
    [600, 600, "stretch", "png", 600, 600],
    [1080, 1920, "crop", "jpeg", 1080, 1920],
    [1920, 1080, "pad", "jpeg", 1920, 1080],
    [512, 512, "fit", "png", 512, 341],
  ] as const;
  const action = page.getByRole("link", { name: "Download Image" });
  const fallback = page.getByRole("link", { name: "Open & Save Image" });
  const names = new Set();
  for (const [width, height, method, format, outWidth, outHeight] of cases) {
    if (width === 713) {
      await upload(page, { format: "jpeg", width: 960, height: 640 });
      await expect(page.getByText(/960 × 640 px · JPG/)).toBeVisible();
      await page.getByText("Advanced settings", { exact: true }).click();
      await page.getByLabel(/Maximum file size/).fill("100");
    } else if (width === 512 && height === 512 && method === "pad") {
      await page.getByLabel(/Maximum file size/).fill("");
    }
    await setSize(page, width, height);
    await page.locator(`input[name="method"][value="${method}"]`).check();
    await page.getByLabel("Output format").selectOption("image/" + format);
    await expect(action).toHaveCount(0);
    await expect(fallback).toHaveCount(0);
    if (format === "webp" && !webp) {
      await page
        .getByRole("button", { name: "Resize Image", exact: true })
        .click();
      await expect(page.locator("#resizer").getByRole("alert")).toContainText(
        "could not encode",
      );
      console.log(
        "Matrix WebP unavailable: browser reported unsupported encoding.",
      );
      continue;
    }
    const path = await download(page, {
      width: outWidth,
      height: outHeight,
      format,
    });
    const bytes = await readFile(path);
    if (width === 713) expect(bytes.length).toBeLessThanOrEqual(100_000);
    const decoded = await sharp(bytes)
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(decoded.info).toMatchObject({ width: outWidth, height: outHeight });
    const url = await action.getAttribute("href");
    expect(url).toMatch(/^blob:/);
    await expect(fallback).toHaveAttribute("href", url!);
    await expect(
      page.getByRole("img", { name: "Resized", exact: true }),
    ).toHaveAttribute("src", url!);
    const content = await page.evaluate(async (url) => {
      const response = await fetch(url!);
      return {
        type: response.headers.get("content-type"),
        bytes: Array.from(new Uint8Array(await response.arrayBuffer())),
      };
    }, url);
    expect(content.type).toBe("image/" + format);
    expect(Buffer.from(content.bytes).equals(bytes)).toBe(true);
    if (format === "png")
      expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    if (format === "jpeg")
      expect(bytes.subarray(0, 3).toString("hex")).toBe("ffd8ff");
    if (format === "webp") {
      expect(bytes.subarray(0, 4).toString()).toBe("RIFF");
      expect(bytes.subarray(8, 12).toString()).toBe("WEBP");
    }
    const name = await action.getAttribute("download");
    expect(names.has(name)).toBe(false);
    names.add(name);
    console.log("Matrix saved", name, bytes.length + " bytes");
    if (format === "png") {
      const [popup] = await Promise.all([
        page.waitForEvent("popup"),
        fallback.click(),
      ]);
      await popup.waitForURL(url!);
      await expect
        .poll(() =>
          popup
            .locator("img")
            .first()
            .evaluate((img: HTMLImageElement) => [
              img.naturalWidth,
              img.naturalHeight,
            ]),
        )
        .toEqual([outWidth, outHeight]);
      await popup.close();
      await page.getByRole("button", { name: "Share Image" }).click();
      await expect(page.locator("html")).toHaveAttribute(
        "data-shared-file",
        [name, "image/png", bytes.length].join("|"),
      );
    }
  }
});

test("result actions fit mobile widths and support keyboard use", async ({
  page,
}) => {
  await page.goto("/");
  await upload(page);
  await setSize(page, 800, 800);
  await page.getByRole("button", { name: "Resize Image", exact: true }).click();
  const actions = page.locator(".result-actions");
  const primary = actions.getByRole("link", { name: "Download Image" });
  const save = actions.getByRole("link", { name: "Open & Save Image" });
  const reset = actions.getByRole("button", { name: "Resize Another Image" });
  for (const [width, height] of [
    [320, 740],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    const area = (await actions.boundingBox())!;
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect((await primary.boundingBox())!.width).toBeCloseTo(area.width, 0);
    for (const control of [primary, save, reset])
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  }
  await expect(save).toHaveAccessibleDescription(
    "Open your image, press and hold, then choose Save or Download.",
  );
  await page.setViewportSize({ width: 320, height: 740 });
  const help = actions.getByText("Need more help saving?", { exact: true });
  await expect(
    actions.getByText("iPhone and iPad", { exact: true }),
  ).toBeHidden();
  await help.focus();
  await page.keyboard.press("Enter");
  for (const title of ["Android", "iPhone and iPad", "Desktop"])
    await expect(actions.getByText(title, { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.keyboard.press("Space");
  await expect(
    actions.getByText("iPhone and iPad", { exact: true }),
  ).toBeHidden();
  await expect(actions.locator("svg.result-save-arrow")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  await primary.focus();
  await page.keyboard.press("Tab");
  await expect(save).toBeFocused();
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.keyboard.press("Enter"),
  ]);
  await popup.close();
  await reset.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Select Image" }),
  ).toBeFocused();
});

test("explains HEIC and accepts JPEG bytes returned by a photo picker", async ({
  page,
}) => {
  await page.goto("/");
  const heifHeader = Buffer.from([
    0, 0, 0, 20, 102, 116, 121, 112, 109, 105, 102, 49, 0, 0, 0, 0, 104, 101,
    105, 99,
  ]);
  await imageInput(page).setInputFiles(
    input("photo.jpg", "image/jpeg", heifHeader),
  );
  await expect(page.locator("#resizer").getByRole("alert")).toContainText(
    "Most Compatible",
  );
  await expect(page.getByRole("link", { name: "Download Image" })).toHaveCount(
    0,
  );
  const jpeg = await fixture({ format: "jpeg" });
  await imageInput(page).setInputFiles(input("fixture.heic", "", jpeg.buffer));
  await expect(page.getByText(/240 × 120 px · JPG/)).toBeVisible();
  await setSize(page, 100, 100);
  await download(page, { width: 100, height: 100, format: "jpeg" });
});

test("file share is optional and cancellation leaves current output usable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => true });
    Object.defineProperty(navigator, "share", {
      value: undefined,
      configurable: true,
    });
  });
  await page.goto("/");
  await upload(page);
  await setSize(page, 100, 100);
  await download(page, { width: 100, height: 100, format: "png" });
  const share = page.getByRole("button", { name: "Share Image" });
  await expect(share).toHaveCount(0);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", {
      value: async ({ files }: ShareData) => {
        const file = files?.[0];
        if (file) document.documentElement.dataset.shareName = file.name;
        throw new DOMException("Cancelled", "AbortError");
      },
    });
  });
  await setSize(page, 200, 200);
  await page.getByRole("button", { name: "Resize Image", exact: true }).click();
  const link = page.getByRole("link", { name: "Download Image" });
  const name = await link.getAttribute("download");
  await share.click();
  await share.click();
  await expect(page.locator("html")).toHaveAttribute("data-share-name", name!);
  await expect(
    page.getByRole("status", { name: "Download status" }),
  ).toBeEmpty();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    link.click(),
  ]);
  expect(await sharp(await file.path()).metadata()).toMatchObject({
    width: 200,
    height: 200,
    format: "png",
  });
});

test("decoded pixels show that Pad and Crop preserve proportions while Stretch changes them", async ({
  page,
}) => {
  const marker = await sharp({
    create: { width: 80, height: 80, channels: 3, background: "#f02525" },
  })
    .png()
    .toBuffer();
  const source = await sharp({
    create: { width: 320, height: 160, channels: 3, background: "#222222" },
  })
    .composite([{ input: marker, left: 120, top: 40 }])
    .png()
    .toBuffer();
  await page.goto("/");
  await imageInput(page).setInputFiles(
    input("fixture.png", "image/png", source),
  );
  await expect(widthField(page)).toHaveValue("320");
  await setSize(page, 160, 160);
  for (const [method, expectedWidth, expectedHeight] of [
    ["pad", 40, 40],
    ["crop", 80, 80],
    ["stretch", 40, 80],
  ] as const) {
    await page.locator(`input[name="method"][value="${method}"]`).check();
    const path = await download(page, {
      width: 160,
      height: 160,
      format: "png",
    });
    const { data, info } = await sharp(path)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const isRed = (x: number, y: number) => {
      const i = (y * info.width + x) * info.channels;
      return data[i] > 170 && data[i + 1] < 100;
    };
    const indices = Array.from({ length: 160 }, (_, i) => i);
    expect(
      Math.abs(indices.filter((x) => isRed(x, 80)).length - expectedWidth),
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(indices.filter((y) => isRed(80, y)).length - expectedHeight),
    ).toBeLessThanOrEqual(2);
  }
});

test("captures screenshots and local performance metrics", async ({
  page,
  browserName,
}) => {
  test.skip(
    !screenshotDir || browserName !== "chromium",
    "Optional Chromium screenshots",
  );
  await mkdir(screenshotDir!, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.addInitScript(() => {
    const metrics = { lcp: 0, cls: 0 };
    Object.assign(window, { sizesolvedMetrics: metrics });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) metrics.lcp = entry.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & {
          hadRecentInput: boolean;
          value: number;
        };
        if (!shift.hadRecentInput) metrics.cls += shift.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  const capture = (name: string, fullPage = false) =>
    page.screenshot({ path: join(screenshotDir!, name + ".png"), fullPage });
  if (process.env.NEXT_PUBLIC_AD_PREVIEW_ENABLED === "true") {
    await page.goto("/");
    await expect(
      page.getByLabel("Advertisement placement preview").first(),
    ).toBeVisible();
    await capture("advertisement-placements", true);
    await upload(page);
    await setSize(page, 100, 100);
    await download(page, { width: 100, height: 100, format: "png" });
    await expect(page.locator(".ad-result")).toBeVisible();
    await page.locator(".ad-result").scrollIntoViewIfNeeded();
    await capture("advertisement-below-result");
    return;
  }
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await capture("desktop-homepage", true);
  console.log(
    "Local navigation metrics",
    await page.evaluate(() => {
      const nav = performance.getEntriesByType(
        "navigation",
      )[0] as PerformanceNavigationTiming;
      return {
        ...(window as unknown as { sizesolvedMetrics: object })
          .sizesolvedMetrics,
        domContentLoaded: nav.domContentLoadedEventEnd,
        transferBytes:
          nav.transferSize +
          performance
            .getEntriesByType("resource")
            .reduce(
              (sum, e) => sum + (e as PerformanceResourceTiming).transferSize,
              0,
            ),
      };
    }),
  );
  await upload(page, { format: "jpeg" });
  await setSize(page, 512, 512);
  await page.getByRole("radio", { name: /Crop Fill/ }).check();
  await page.getByText("Advanced settings", { exact: true }).click();
  await capture("desktop-editor", true);
  await page.evaluate(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (message: unknown) {
      setTimeout(() => send.call(this, message), 1_500);
    };
  });
  const completed = download(page, { width: 512, height: 512, format: "jpeg" });
  await expect(page.getByRole("status")).toContainText("Resizing your image");
  await page.getByRole("status").scrollIntoViewIfNeeded();
  await capture("desktop-processing");
  await completed;
  await page
    .getByRole("heading", { name: "Your image is ready" })
    .scrollIntoViewIfNeeded();
  await capture("desktop-result");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await capture("mobile-homepage", true);
  await page.locator(".mobile-nav summary").click();
  await capture("mobile-navigation");
  await page.locator(".mobile-nav summary").click();
  await imageInput(page).setInputFiles(
    input("bad.png", "image/png", Buffer.from("not an image")),
  );
  await expect(page.locator("#resizer").getByRole("alert")).toBeVisible();
  await capture("mobile-error");
  await upload(page);
  await capture("mobile-editor", true);
  await setSize(page, 100, 100);
  await download(page, { width: 100, height: 100, format: "png" });
  await page
    .getByRole("heading", { name: "Your image is ready" })
    .scrollIntoViewIfNeeded();
  await page
    .locator(".result")
    .screenshot({ path: join(screenshotDir!, "mobile-result.png") });
  await page.locator(".result-actions").screenshot({
    path: join(screenshotDir!, "mobile-result-actions-390.png"),
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.locator(".result-actions").screenshot({
    path: join(screenshotDir!, "mobile-result-actions-320.png"),
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/resize-image-to-1080x1350/");
  await capture("mobile-size-page", true);
});
