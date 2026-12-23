const studioPhoto = "https://media.base44.com/images/public/6b10371899fcac0713172fd2/5376d397742c7ef70e698886986089c0_about.webp";
import { createFileRoute } from "@tanstack/react-router";
import { ActionLink } from "@/components/public/ActionLink";
import { MessageStudio } from "@/components/public/MessageStudio";
import { PageIntro } from "@/components/public/PageIntro";
import { PublicShell } from "@/components/public/PublicShell";
import { Section } from "@/components/public/Section";
import { StartBand } from "@/components/public/StartBand";
import { getPublicSettings } from "@/lib/public-settings-fns";
import { STUDIO_GLIMPSE } from "@/features/intake/content";

export const Route = createFileRoute("/about")({
  // Only the studio's published phone number is read here; everything else stays private.
  loader: () => getPublicSettings().catch(() => null),
  head: () => ({
    meta: [
      { title: "About the Studio — ORA Collective Studios" },
      {
        name: "description",
        content:
          "ORA Collective Studios is an apparel design and production studio working with businesses, organizations and brands on uniforms, merchandise, original garments and samples.",
      },
      { name: "theme-color", content: "#F6F4ED" },
      { property: "og:image", content: studioPhoto },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "About the Studio — ORA Collective Studios" },
      { property: "og:description", content: "Design, sourcing, development and production coordination, one studio." },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  const settings = Route.useLoaderData();
  const phone = settings?.studio_phone;

  return (
    <PublicShell>
      <PageIntro
        eyebrow="ORA Collective Studios"
        title={
          <>
            About <em>the studio</em>
          </>
        }
        lead="We design, source and produce apparel for businesses, organizations and independent brands."
      />

      <img src={studioPhoto} alt="Garment samples, folded fabric and pattern paper in a sunlit atelier."
        width="1536" height="1024" className="h-[78vw] w-full object-cover object-[65%_55%] md:h-[40vw] md:object-[50%_61%]" />
      <section className="pub-frame grid gap-7 py-[var(--pub-space-band)] md:grid-cols-2 md:gap-[7vw]">
        <div>
          <p className="pub-eyebrow">How we work</p>
          <h2 className="pub-title mt-5">One point <em>of contact.</em></h2>
        </div>
        <div className="pub-lead space-y-4">
          <p>ORA grew out of a background in operations and supply chain management. We bring that experience to apparel by planning how a design will be sourced, made and delivered from the first conversation.</p>
          <p>One point of contact follows your project through delivery. Bring a logo, a reference or a sample. We’ll explain what’s possible, help you choose a starting point and agree on the details with you.</p>
        </div>
      </section>
      <Section tone="ink">
        <ol className="grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
          {STUDIO_GLIMPSE.pillars.map((pillar) => (
            <li key={pillar.title} className="border-t border-pub-line pt-4">
              <h3 className="font-ora-display text-[2.1rem] leading-none">{pillar.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-pub-muted">{pillar.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <div className="pub-frame">
        <div className="mt-[clamp(40px,6vw,72px)] border-t border-pub-line pt-8">
          <p className="pub-eyebrow">Talk to us</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-10 gap-y-4">
            <MessageStudio className="inline-flex min-h-[44px] items-center gap-3 text-[15px] underline decoration-pub-line-strong underline-offset-[6px] transition-colors hover:text-pub-oak hover:decoration-pub-ink" />
            {phone ? (
              <a
                href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                className="inline-flex min-h-[44px] items-center text-[15px] text-pub-muted transition-colors hover:text-pub-ink"
              >
                {phone}
              </a>
            ) : null}
            <ActionLink to="/services" quiet>
              See the two services
            </ActionLink>
          </div>
        </div>
      </div>

      <div className="mt-[clamp(48px,7vw,96px)]">
        <StartBand
          title="Every creation begins with an idea."
          body="Tell us what you envision. We'll guide you through the rest — garment, artwork, quantity and date."
        />
      </div>
    </PublicShell>
  );
}
