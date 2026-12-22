import { Link } from "@tanstack/react-router";
import { PublicShell } from "./PublicShell";
import { StartBand } from "./StartBand";
import { SERVICES } from "./navigation";
import { SERVICE_DETAIL } from "./services-content";
import { SERVICE_IMAGERY } from "./service-imagery";
import { Image } from "@/components/ui/image";

const pad2 = (n) => String(n).padStart(2, "0");

/**
 * Both service detail pages share this layout; only the service and its copy change.
 *
 * The page stays on the light canvas it lands on. Priority comes from scale, a framed photograph
 * and one limestone strip holding the three facts that decide whether this is the visitor's path —
 * the only dark marks are the numeral ink and the single filled action.
 */
export function ServiceDetail({ serviceKey }) {
  const service = SERVICES[serviceKey];
  const detail = SERVICE_DETAIL[serviceKey];
  const imagery = SERVICE_IMAGERY[serviceKey];
  const [firstWord, ...rest] = service.name.split(" ");

  return (
    <PublicShell>
      <section className="pub-masthead">
        {/* Type-led: the heading holds columns 1–7, the description and the action sit on its
            baseline across columns 8–12. */}
        <div className="pub-frame grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-x-8">
          <div className="lg:col-span-7">
            <p className="pub-eyebrow">Services — {serviceKey === "custom" ? "01 B" : "01 A"}</p>
            <h1 className="pub-title mt-6">
              {firstWord} <em>{rest.join(" ")}</em>
            </h1>
          </div>

          <div className="lg:col-span-5">
            <p className="max-w-[42ch] text-[clamp(1rem,1.4vw,1.15rem)] leading-[1.6] text-pub-muted">
              {detail.promise}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-3">
              <Link
                to="/"
                hash="begin"
                search={{ service: serviceKey }}
                className="inline-flex min-h-[52px] items-center bg-pub-ink px-6 text-[12px] font-medium uppercase tracking-[0.16em] text-pub-canvas transition-colors hover:bg-[#3a2f26] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus"
              >
                {service.cta}
              </Link>
              <Link
                to="/services"
                className="inline-flex min-h-[44px] items-center text-[12px] uppercase tracking-[0.16em] text-pub-muted transition-colors hover:text-pub-ink"
              >
                Compare both
              </Link>
            </div>
          </div>

        </div>

        {/* The three facts that decide the path, before any reading. */}
        <div className="pub-tex pub-tex-concrete mt-[clamp(40px,5vw,64px)] border-y border-pub-line bg-pub-plane">
          <dl className="pub-frame grid gap-x-8 gap-y-6 py-8 sm:grid-cols-3">
            {detail.facts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-[12px] uppercase tracking-[0.14em] text-pub-oak">{fact.label}</dt>
                <dd className="mt-2 font-ora-display text-[clamp(1.3rem,2vw,1.7rem)] leading-[1.15]">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* One photograph, full width, in the same slot on both pages: only the subject changes.
          Cut by the page's own hairlines rather than framed, so it belongs to the composition. */}
      <figure className="mt-[clamp(40px,5vw,64px)]">
        <div className="border-y border-pub-line">
          <Image
            src={imagery.band.src}
            alt={imagery.band.alt}
            loading="lazy"
            className="h-[clamp(220px,44vw,560px)] w-full"
          />
        </div>
        <figcaption className="pub-frame pt-3 text-[11px] uppercase tracking-[0.16em] text-pub-muted">
          {imagery.band.caption}
        </figcaption>
      </figure>

      {/* The reading sections: large numerals so the eye has somewhere to land. */}
      <div className="pub-frame">
        <div className="grid gap-10 py-[clamp(44px,6vw,80px)] md:grid-cols-3 md:gap-8">
          {detail.sections.map((section, i) => (
            <section key={section.title} className="border-t border-pub-line pt-6">
              <span
                aria-hidden="true"
                className="font-ora-display text-[clamp(1.9rem,3vw,2.6rem)] italic leading-none text-pub-oak"
              >
                {pad2(i + 1)}
              </span>
              <h2 className="mt-3 text-[12px] uppercase tracking-[0.14em]">{section.title}</h2>
              <p className="mt-3 text-[16px] leading-[1.65] text-pub-muted">{section.body}</p>
            </section>
          ))}
        </div>
      </div>

      {/* What actually happens once they send the brief. */}
      <div className="pub-frame">
        <div className="border-t border-pub-line pt-[clamp(32px,4vw,56px)]">
          <p className="pub-eyebrow">What happens next</p>
          <ol className="mt-6 grid gap-8 md:grid-cols-3">
            {detail.next.map((step, i) => (
              <li key={step.title} className="border-t border-pub-line pt-5">
                <span aria-hidden="true" className="text-[12px] tabular-nums tracking-[0.14em] text-pub-oak">
                  {pad2(i + 1)}
                </span>
                <h3 className="mt-2 font-ora-display text-[clamp(1.4rem,2vw,1.85rem)] leading-tight">
                  {step.title}
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-pub-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="pub-frame pt-[clamp(32px,4vw,56px)]">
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

      <div className="mt-[clamp(40px,6vw,80px)]">
        <StartBand
          title={serviceKey === "custom" ? "Bring the piece that doesn't exist yet." : "Bring the garment. We'll make it yours."}
          body="Tell us what you envision, the quantity and the date you have in mind. An inquiry starts a conversation, not an order."
          service={serviceKey}
        />
      </div>
    </PublicShell>
  );
}