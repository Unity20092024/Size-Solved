# SizeSolved

SizeSolved is a free, browser-based JPG, PNG and WebP resizer. It accepts exact pixel dimensions and provides Pad, Crop, Fit and Stretch. Image bytes stay in browser memory. The site exports to static files and requires no API server, database, accounts or paid image-processing service.

## Run locally

Use Node.js 24 LTS and npm.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Visit http://localhost:3000. The npm scripts bundle the image worker before starting Next.js or building the site.

## Verify and build

```sh
npm run lint
npm test
npx playwright install --with-deps
npm run build
npm run test:e2e
```

Playwright serves the exported `out/` directory on loopback and tests Chromium, Firefox and WebKit. To inspect the same output independently, run `node scripts/serve.mjs` and open http://127.0.0.1:4173. A development server is unnecessary for browser tests. Use `npm run format` to apply Prettier.

To generate the review screenshots, build with ordinary defaults and run:

```sh
SIZE_SCREENSHOTS=/absolute/path/to/screenshots npm run test:e2e -- --project=chromium --grep 'captures screenshots'
```

To generate the advertisement preview screenshot, repeat the build and capture with `NEXT_PUBLIC_AD_PREVIEW_ENABLED=true` in both commands and indexing disabled. Preview slots are inert. Use a regular build for deployment.

## Static hosting

Deploy only after the site owner approves. On Cloudflare Pages, configure the repository, the approved production branch, Node.js 24, build command `npm run build` and output directory `out`. Any static host can serve the export using directory indexes, `404.html` for missing routes and equivalent response headers to `public/_headers`. The generated `worker/` directory must be served with JavaScript MIME types.

Use the configured HTTPS canonical domain and set `NEXT_PUBLIC_INDEXABLE=true` only for the approved production build. Keep indexing off for previews and staging. Set the deployment’s variables before building. When a production build is authorized, check HTTPS, canonical and Open Graph tags, robots, sitemap, and custom 404 from the production hostname. Configure any optional Google Search Console verification value supplied by the owner. DNS and Search Console changes are independent of the build.

The static headers include MIME sniffing, framing, referrer and permission controls. If adding a Content Security Policy, test the default export with Next’s inline hydration scripts, same-origin fonts and worker, blob previews/downloads and Pica's WebAssembly. Add Google and consent-provider origins only for services actually enabled, and validate the policy in report-only mode before enforcement.

## Build-time configuration

All `NEXT_PUBLIC_*` settings are public and compile into the generated site. Rebuild after editing them. See [.env.example](.env.example) for names and defaults.

| Setting                                    | Purpose                                                                                                                                                                                       |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site URL and indexing                      | Canonical HTTPS URL and explicit production indexing switch. A preview build defaults to noindex, disallows crawlers and omits production URLs from the sitemap.                              |
| Contact email                              | Public contact address. The contact page shows an unavailable message until supplied.                                                                                                         |
| AdSense enable, client ID and slot IDs     | Manual display placements below the workspace, between content and on wide desktop. Below-result is available when the below-tool slot is absent. All ads require consent as described below. |
| Google Analytics enable and measurement ID | Optional analytics. A visitor can allow or disable it in Privacy Policy or Cookie Policy. Events contain action names and omit image data, filenames, paths and EXIF.                         |
| Google site verification                   | Owner-provided Search Console verification token.                                                                                                                                             |
| Ad preview                                 | Inert labeled boxes for development or a non-indexable private export.                                                                                                                        |
| Affiliate label and URL                    | Optional owner-approved HTTPS destination and descriptive label. The disclosed link appears below the homepage FAQ when both values are present.                                              |

### AdSense and consent

Keep AdSense disabled until the owner has approved the site, publisher settings and required consent configuration. Obtain real publisher and ad-unit IDs from the approved account. Use manual display units and keep Auto ads off for this layout. Add the owner-authorized publisher's exact ads.txt record if Google supplies one.

Integrate a Google-certified CMP where required and follow its Google consent signal and privacy-choice setup. Configure the chosen CMP’s integration to call `window.setSizeSolvedAdsConsent(true)` after it has resolved that display ads may load, and call it with `false` when permission is declined or revoked. Invoke the adapter once it is installed and on each consent change. The default state is denied. The adapter is a loading gate and the CMP supplies the actual consent signals. Test granted, denied, revoked and unavailable CMP states with the chosen provider before enabling ad delivery. Analytics has its own opt-in and keeps Google advertising signals denied.

## Maintain the site

- Edit color and type tokens in `app/globals.css`. The self-hosted League Spartan and DM Sans packages use the SIL Open Font License. `public/brand/` includes the standalone symbol, outlined wordmark variants, touch icon and social graphic.
- Edit preset dimensions in `lib/geometry.ts` and review the matching page copy in `lib/content.ts`. Metadata, structured data and sitemap all use the same page catalog. Add an indexable size page only when it has useful, size-specific guidance.
- Edit legal and informational copy in `lib/content.ts`, then have the owner review it against the actual hosting and optional services before launch.
- Image geometry and byte limits live in `lib/geometry.ts`. The engine uses File and Blob APIs, drag-and-drop, object URLs, the Canvas 2D API, Pica, and where available, ImageBitmap, OffscreenCanvas and a Web Worker. An HTML Canvas fallback runs when the worker path is unavailable.

## Supported limits

Still images only. The current limits are 25 MiB compressed input, 8,192 pixels per side, 24 megapixels for the decoded input or requested output, and a conservative working-memory estimate. Device memory and browser encoder support can impose lower limits. Native encoders determine file sizes. PNG stays lossless, quality search is bounded, and the tool reports when a maximum could not be met. Cancellation stops an active worker immediately. HTML Canvas work already underway can take time to release its buffers.

Core image processing has no per-image service charge. Static hosting may be available within the selected provider’s free allowance. Domain renewal and any optional CMP or hosting upgrades depend on the owner’s providers, contracts and traffic. No paid services are provisioned by this repository.
