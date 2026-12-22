import { Link } from "@tanstack/react-router";
import { ActionLink } from "./ActionLink";
import { PageIntro } from "./PageIntro";
import { PublicShell } from "./PublicShell";
import { StartBand } from "./StartBand";
import { SERVICES } from "./navigation";
import { SERVICE_DETAIL } from "./services-content";

/** Both service detail pages share this layout; only the service and its copy change. */
export function ServiceDetail({ serviceKey }) {
  const service = SERVICES[serviceKey];
  const detail = SERVICE_DETAIL[serviceKey];
  const [firstWord, ...rest] = service.name.split(" ");

  return (
    <PublicShell>
      <PageIntro
        eyebrow="Services"
        index={serviceKey === "custom" ? "01 B" : "01 A"}
        title={
          <>
            {firstWord} <em>{rest.join(" ")}</em>
          </>
        }
        lead={service.sentence}
      >
        <div className="mt-10 flex flex-wrap items-center gap-x-10 gap-y-3">
          <ActionLink to="/" hash="begin">
            {service.cta}
          </ActionLink>
          <Link
            to="/services"
            className="inline-flex min-h-[44px] items-center text-[13px] uppercase tracking-[0.14em] text-pub-muted transition-colors hover:text-pub-ink"
          >
            Compare both
          </Link>
        </div>
      </PageIntro>

      <div className="pub-frame">
        <div className="mt-[clamp(40px,6vw,72px)] grid gap-10 border-t border-pub-line pt-10 md:grid-cols-3 md:gap-8">
          {detail.sections.map((section, i) => (
            <section
              key={section.title}
              className="md:border-l md:border-pub-line md:pl-6 md:first:border-l-0 md:first:pl-0"
            >
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="pub-eyebrow">{section.title}</h2>
                <span className="pub-numeral text-[13px]">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <p className="mt-4 text-[15.5px] leading-[1.65]">{section.body}</p>
            </section>
          ))}
        </div>

        <div className="mt-[clamp(40px,6vw,72px)] border-t border-pub-line pt-8">
          <p className="text-[14px] leading-[1.6] text-pub-muted">
            {detail.crossover.text}{" "}
            <Link
              to={detail.crossover.to}
              className="underline decoration-pub-line-strong underline-offset-4 transition-colors hover:text-pub-ink hover:decoration-pub-ink"
            >
              {detail.crossover.label}
            </Link>
          </p>
        </div>
      </div>

      <div className="mt-[clamp(48px,7vw,96px)]">
        <StartBand
          title={serviceKey === "custom" ? "Bring the piece that doesn't exist yet." : "Bring the garment. We'll make it yours."}
          body="Tell us what you envision, the quantity and the date you have in mind. An inquiry starts a conversation, not an order."
        />
      </div>
    </PublicShell>
  );
}