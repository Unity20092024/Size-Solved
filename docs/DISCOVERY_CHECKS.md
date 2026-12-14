# SizeSolved discovery verification · 14 December 2026

## Audit and scope

Both older PRs merged. The static export already included presets, structured data, social art and Google verification. Bing verification and worked resizing examples were missing.

Added a crop versus pad calculation, size-specific examples and reusable preset guidance. Added Bing verification and limited verification tags to indexable builds. Preset links reopen dimensions without retaining an image.

## Reproduce

Run npm ci and npm test with Node 24. In a separate local checkout only, set NEXT_PUBLIC_INDEXABLE=true for npm run build, then move the generated out directory to an empty .discovery-review path. Unset the variable, rebuild and run node discovery/verify.mjs. Never upload the review directory. Only the default noindex out directory is suitable for private review. Retain the existing 1200 × 630 card and separate verification settings.

## Local evidence

- 15 regression cases passed. 20 sitemap routes verified across the default build and isolated production configuration. No changes to public DNS or indexing were made.
- Chromium at 375 × 812 loaded 20 pages and decoded 20 social card references at 1200 × 630. The initial states showed no serious or critical axe findings, uncaught page errors or horizontal overflow. External requests were intercepted in the test browser. This checks metadata and image delivery locally, not real social networks.
- Homepage Lighthouse mobile on localhost scored 86 performance and 100 accessibility out of 100. Earlier local performance score was 86. Lab performance varies. Recheck on the intended host after authorization.
- Returning-use behavior was reviewed in source and existing tests where covered. Device persistence, consent behavior and real visits require separate verification. No user data was collected.
- Production ownership, public crawl and social fetches, search service verification and any future analytics remain launch tasks. No ranking, traffic, retention or revenue result is asserted.
