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
