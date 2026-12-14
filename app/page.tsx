import { AffiliatePlacement } from "../components/affiliate";
import { Resizer } from "../components/resizer";
import { AdSlot } from "../components/optional-services";
import {
  FAQ,
  HowItWorks,
  PopularSizes,
  TrustStrip,
  Why,
} from "../components/site";
import { JsonLd } from "../components/json-ld";
import {
  homeTitle,
  homeDescription,
  pageMetadata,
  structuredData,
} from "../lib/seo";
export const metadata = pageMetadata(homeTitle, homeDescription, "/");
export default function Home() {
  return (
    <main id="main">
      <JsonLd data={structuredData("/", homeTitle, homeDescription, true)} />
      <div className="hero-background">
        <div className="container">
          <section className="hero">
            <p className="eyebrow">
              <span /> Free online image resizer
            </p>
            <h1>
              The right size.
              <br />
              <em>Every single time.</em>
            </h1>
            <p className="tagline">
              Your images. Your dimensions. No complications.
            </p>
            <p className="hero-copy">
              Resize your images to exact pixel dimensions in seconds.
              <br className="hero-break" /> Free, private and no registration
              required.
            </p>
          </section>
          <div className="tool-layout">
            <Resizer />
            <AdSlot slot="sidebar" />
          </div>
          <TrustStrip />
          <AdSlot slot="tool" />
        </div>
      </div>
      <div className="container">
        <PopularSizes />
        <HowItWorks />
        <article className="prose preset-copy">
          <h2>How much of a photo will fit a square?</h2>
          <p>Try a 1600 × 1200 photo in the <a href="/resize-image-to-400x400/">400 × 400 resizer</a>. Fit gives you 400 × 300 pixels. Pad adds 50 pixels above and below that picture to make a square. Crop fills the square by trimming the sides. Choose Pad if someone is standing near an edge.</p>
          <p>Bookmark a preset or send its link to a teammate. The dimensions travel with the link. Your image stays in this browser.</p>
        </article>
      </div>
      <Why />
      <div className="container">
        <AdSlot slot="content" />
        <FAQ />
        <AffiliatePlacement />
      </div>
    </main>
  );
}
