import { build } from "esbuild";
await build({
  entryPoints: ["workers/image-processing.worker.ts"],
  outfile: "public/worker/image-processing.js",
  platform: "browser",
  target: "es2022",
  bundle: true,
  minify: true,
  legalComments: "linked",
});
