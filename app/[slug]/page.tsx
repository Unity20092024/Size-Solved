import { notFound } from "next/navigation";
import { Resizer } from "../../components/resizer";
import { AdSlot, PrivacyChoices } from "../../components/optional-services";
import { PopularSizes, TrustStrip } from "../../components/site";
import { JsonLd } from "../../components/json-ld";
import { contactEmail } from "../../lib/config";
import { infoPages, sizePages } from "../../lib/content";
import { dimensions } from "../../lib/geometry";
import { pageMetadata, structuredData } from "../../lib/seo";
export const dynamicParams = false;
export function generateStaticParams() {
  return [
    ...sizePages.map((p) => ({ slug: p.slug })),
    ...Object.keys(infoPages).map((slug) => ({ slug })),
  ];
}
function content(slug: string) {
  const preset = sizePages.find((p) => p.slug === slug);
  const info = Object.hasOwn(infoPages, slug)
    ? infoPages[slug as keyof typeof infoPages]
    : undefined;
  if (!preset && !info) notFound();
  return {
    preset,
    info,
    title: preset
      ? "Resize Image to " + dimensions(preset) + " Pixels"
      : info!.title,
    description: preset ? preset.note : info!.intro,
  };
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { title, description } = content(slug);
  return pageMetadata(title + " | SizeSolved", description, "/" + slug + "/");
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { preset, info, title, description } = content(slug);
  return (
    <main id="main">
      <JsonLd
        data={structuredData("/" + slug + "/", title, description, !!preset)}
      />
      {preset ? (
        <>
          <div className="hero-background">
            <div className="container">
              <section className="hero landing-hero">
                <p className="eyebrow">
                  <span /> {preset.label} · {preset.ratio}
                </p>
                <h1>
                  Resize to <em>{dimensions(preset)}</em> px.
                </h1>
                <p className="tagline">
                  Start with these dimensions or enter your own.
                </p>
              </section>
              <div className="tool-layout">
                <Resizer initial={preset} />
                <AdSlot slot="sidebar" />
              </div>
              <TrustStrip />
              <AdSlot slot="tool" />
            </div>
          </div>
          <div className="container">
            <article className="prose preset-copy">
              <h2>Working with {dimensions(preset)} pixels</h2>
              <p>{preset.note}</p>
              <p>For a clean 50% reduction, start with {preset.width * 2} × {preset.height * 2} pixels. Bookmark this preset to reopen the same target dimensions without saving a photo.</p>
              <p>
                This size has a {preset.ratio} aspect ratio. Choose Crop to fill
                the frame or Pad to keep the whole image. Fit keeps the original
                proportions and can produce a smaller result.
              </p>
            </article>
            <AdSlot slot="content" />
            <PopularSizes related={slug} />
          </div>
        </>
      ) : (
        <article className="container prose info">
          <p className="eyebrow">SizeSolved</p>
          <h1>{info!.title}</h1>
          <p className="intro">{info!.intro}</p>
          {slug === "contact" && (
            <p>
              {contactEmail ? (
                <a href={"mailto:" + contactEmail}>{contactEmail}</a>
              ) : (
                "Contact by email is currently unavailable."
              )}
            </p>
          )}
          {info!.sections.map(([heading, body]) => (
            <section key={heading}>
              <h2>{heading}</h2>
              <p>{body}</p>
            </section>
          ))}
          {["privacy", "cookie-policy"].includes(slug) && <PrivacyChoices />}
        </article>
      )}
    </main>
  );
}
