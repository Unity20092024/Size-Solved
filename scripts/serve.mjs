import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

const root = resolve(process.argv[2] ?? "out");
const port = Number(process.env.PORT ?? 4173);
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
createServer(async (req, res) => {
  let file;
  try {
    const path = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    file = resolve(root, "." + path);
    if (file !== root && !file.startsWith(root + sep))
      throw new Error("Invalid path");
    if ((await stat(file)).isDirectory()) file = resolve(file, "index.html");
    if (!(await stat(file)).isFile()) throw new Error("Invalid file");
    res.statusCode = 200;
  } catch {
    file = resolve(root, "404.html");
    res.statusCode = 404;
  }
  res.setHeader(
    "Content-Type",
    mime[extname(file)] ?? "application/octet-stream",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "HEAD") return res.end();
  createReadStream(file)
    .on("error", () => res.end())
    .pipe(res);
}).listen(port, process.env.BIND_HOST ?? "127.0.0.1", () =>
  console.log("Serving static export on port " + port),
);
