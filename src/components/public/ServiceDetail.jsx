import { Link } from "@tanstack/react-router";
import { DESKTOP_ROOM_URL } from "@/components/landing/StudioDesktopHero";
import { PublicShell } from "./PublicShell";
import { StartBand } from "./StartBand";
import { SERVICES } from "./navigation";
import { SERVICE_DETAIL } from "./services-content";

const pad2 = (n) => String(n).padStart(2, "0");

/**
 * Both service detail pages share this layout; only the service and its copy change.
 *
 * The order is deliberate: the promise and the three facts that decide whether this is the
 * visitor's path sit on the dark band they land on, so nothing has to be hunted for. The reading
 * sections follow, then what actually happens after they send the brief.
 */
export function ServiceDetail({ serviceKey }) {
  const service = SERVICES[serviceKey];
  const detail = SERVICE_DETAIL[serviceKey];
  const [firstWord, ...rest] = service.name.split(" ");

  return (
    <PublicShell>
      <section className="pub-band">
        <img
          src={DESKTOP_ROOM_URL}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 -z-10 h-full w-full object-cover opacity-[0.22]"
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-ora-base/75 via-ora-base/90 to-ora-base" />

        <div className="pub-frame pb-[clamp(40px,6vw,72px)] pt-[clamp(52px,7vw,96px)]">
          <p className="pub-eyebrow text-ora-champagne">
            Services — {serviceKey === "custom" ? "01 B" : "01 A"}
          </p>
          <h1 className="mt-6 font-ora-display text-[clamp(2.8rem,7vw,5.2rem)] leading-[0.95] text-ora-parchment">
            {firstWord} <em className="italic">{rest.join(" ")}</em>
          </h1>
          <p className="mt-6 max-w-[46ch] text-[clamp(1rem,1.5vw,1.2rem)] font-light leading-[1.6] text-ora-cream/85">
            {detail.promise}
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-x-10 gap-y-3">
            <Link
              to="/"
              hash="begin"
              className="inline-flex min-h-[52px] items-center gap-3 bg-ora-champagne px-6 text-[12px] font-medium uppercase tracking-[0.16em] text-ora-on-champagne transition-colors hover:bg-[hsl(39_38%_63%)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus"
            >
              {service.cta}
            </Link>
            <Link
              to="/services"
              className="inline-flex min-h-[44px] items-center text-[12px] uppercase tracking-[0.16em] text-ora-muted transition-colors hover:text-ora-parchment"
            >
              Compare both
            </Link>
          </div>

          {/* The three facts that decide the path, before any reading. */}
          <dl className="mt-[clamp(40px,5vw,64px)] grid gap-x-8 gap-y-6 border-t border-white/20 pt-7 sm:grid-cols-3">
            {detail.facts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-[10.5px] uppercase tracking-[0.22em] text-ora-champagne">{fact.label}</dt>
                <dd className="mt-2 font-ora-display text-[clamp(1.3rem,2vw,1.7rem)] leading-[1.15] text-ora-parchment">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* The reading sections: large numerals so the eye has somewhere to land. */}
      <div className="pub-frame">
        <div className="grid gap-10 py-[clamp(44px,6vw,80px)] md:grid-cols-3 md:gap-8">
          {detail.sections.map((section, i) => (
            <section key={section.title} className="border-t border-pub-line pt-6">
              <span aria-hidden="true" className="font-ora-display text-[clamp(1.9rem,3vw,2.6rem)] italic leading-none text-pub-oak">
                {pad2(i + 1)}
              </span>
              <h2 className="mt-3 text-[11.5px] uppercase tracking-[0.22em]">{section.title}</h2>
              <p className="mt-3 text-[15px] leading-[1.65] text-pub-muted">{section.body}</p>
            </section>
          ))}
        </div>
      </div>

      {/* What actually happens once they send the brief. */}
      <section className="border-y border-pub-line bg-pub-plane">
        <div className="pub-frame py-[clamp(40px,6vw,76px)]">
          <p className="pub-eyebrow">What happens next</p>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {detail.next.map((step, i) => (
              <li key={step.title} className="border-t border-pub-line pt-5">
                <span aria-hidden="true" className="text-[11px] tabular-nums tracking-[0.2em] text-pub-oak">
                  {pad2(i + 1)}
                </span>
                <h3 className="mt-2 font-ora-display text-[clamp(1.4rem,2vw,1.85rem)] leading-tight">{step.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-pub-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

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
        />
      </div>
    </PublicShell>
  );
}