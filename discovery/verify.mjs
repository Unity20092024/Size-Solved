import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { site } from "./site.mjs";
const root = site.origin;
const read = (dir, f) => readFileSync(dir + "/" + f, "utf8");
const stage = site.stage || "dist",
  prod = ".discovery-review";
const sitemap = read(prod, "sitemap.xml");
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
assert.equal(new Set(urls).size, site.count);
assert.equal(urls.length, site.count);
assert(read(prod, "robots.txt").includes("Sitemap: " + root + "/sitemap.xml"));
assert(!/noindex/i.test(read(prod, "_headers")));
assert(/Disallow: \//i.test(read(stage, "robots.txt")));
const links = new Map();
for (const dir of [stage, prod]) {
  const titles = new Set(),
    descriptions = new Set();
  for (const url of urls) {
    const path = new URL(url).pathname;
    assert.equal(root + path, url);
    const file =
      path === "/"
        ? "index.html"
        : path.slice(1) +
          (path.endsWith("/")
            ? "index.html"
            : site.fallback
              ? "/index.html"
              : ".html");
    const html = read(dir, file);
    const head = html.split("</head>")[0];
    const robots = head.match(/name="robots" content="([^"]+)"/)?.[1] || "";
    assert.equal(robots.includes("noindex"), dir === stage, url + " robots");
    assert(
      !/googletagmanager\.com|google-analytics\.com|pagead2\.googlesyndication\.com|static\.cloudflareinsights\.com/.test(
        html,
      ),
    );
    assert(/<h1[ >]/.test(html), url + " heading");
    if (dir === stage) continue;
    assert(
      head.includes('rel="canonical" href="' + url + '"'),
      url + " canonical",
    );
    assert(
      head.includes('property="og:url" content="' + url + '"'),
      url + " OG",
    );
    const title = head.match(/<title>(.*?)<\/title>/s)?.[1],
      description = head.match(/name="description" content="([^"]+)"/)?.[1];
    assert(
      title &&
        description &&
        !titles.has(title) &&
        !descriptions.has(description),
      url + " duplicate/empty",
    );
    titles.add(title);
    descriptions.add(description);
    const image = head.match(/property="og:image" content="([^"]+)"/)?.[1];
    assert(
      image?.startsWith(root + "/") &&
        existsSync(dir + new URL(image).pathname),
      url + " image",
    );
    assert(head.includes('name="twitter:card" content="summary_large_image"'));
    const blocks = [
      ...html.matchAll(
        /<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs,
      ),
    ];
    assert(blocks.length, url + " schema");
    for (const m of blocks) JSON.parse(m[1]);
    links.set(
      url,
      [...html.matchAll(/<a\b[^>]*href="(\/[^"]*)"/g)].map(
        (m) => root + m[1].split(/[?#]/)[0],
      ),
    );
  }
}
const visited = new Set([root + "/"]);
for (const url of visited)
  for (const target of links.get(url) || []) {
    if (links.has(target)) visited.add(target);
  }
assert.deepEqual(
  urls.filter((u) => !visited.has(u)),
  [],
  "Unreachable without JavaScript",
);
console.log(
  site.name,
  urls.length,
  "routes verified in both modes. All sitemap entries reachable from home.",
);
