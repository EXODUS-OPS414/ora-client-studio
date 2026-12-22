import { createFileRoute } from "@tanstack/react-router";
import { ActionLink } from "@/components/public/ActionLink";
import { MessageStudio } from "@/components/public/MessageStudio";
import { PageIntro } from "@/components/public/PageIntro";
import { PublicShell } from "@/components/public/PublicShell";
import { Section } from "@/components/public/Section";
import { StartBand } from "@/components/public/StartBand";
import { getPublicSettings } from "@/lib/public-settings-fns";
import { STUDIO_GLIMPSE } from "@/features/intake/content";
import { DESKTOP_ROOM_URL } from "@/components/landing/StudioDesktopHero";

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
        eyebrow="About"
        index="03"
        title={
          <>
            About <em>the studio</em>
          </>
        }
        lead="ORA Collective Studios is an apparel design and production studio. We work with businesses, organizations and brands on uniforms, merchandise, original garments and sample development."
      />

      <figure className="pub-frame mt-[clamp(32px,4vw,56px)]">
        <img
          src={DESKTOP_ROOM_URL}
          alt="Inside the ORA studio."
          loading="lazy"
          className="aspect-[16/7] w-full bg-pub-plane object-cover opacity-[0.45]"
        />
        <figcaption className="mt-3 flex items-baseline justify-between gap-4 border-t border-pub-line pt-3 text-[10.5px] uppercase tracking-[0.2em] text-pub-muted">
          <span>The studio</span>
          <span>Design, sourcing, development, production</span>
        </figcaption>
      </figure>

      <Section index="01" title="One studio, four disciplines." intro="One studio across the four things an apparel project needs.">
        <ol className="grid gap-px overflow-hidden border border-pub-line bg-pub-line sm:grid-cols-2 lg:grid-cols-4">
          {STUDIO_GLIMPSE.pillars.map((pillar) => (
            <li key={pillar.title} className="bg-pub-canvas p-7">
              <span className="pub-numeral text-[12px]">{pillar.numeral}</span>
              <h3 className="mt-6 font-ora-display text-[clamp(1.5rem,2vw,1.9rem)] leading-none">{pillar.title}</h3>
              <p className="mt-3 text-[14px] leading-[1.6] text-pub-muted">{pillar.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section tone="ink" index="02" title="How we work">
        <div className="grid gap-8 border-t border-ora-cream/15 pt-8 md:grid-cols-2 md:gap-16">
          <p className="text-[15.5px] leading-[1.65] text-ora-cream">
            You are not handed between a designer, a supplier and a printer. The studio that reads your inquiry is the
            studio that follows the order through development, production and delivery.
          </p>
          <p className="text-[15.5px] leading-[1.65] text-ora-cream">
            We work from what you already have — an idea, a logo, a reference or a sample — and tell you plainly what is
            possible before anything is committed. An inquiry starts a conversation, not an order.
          </p>
        </div>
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