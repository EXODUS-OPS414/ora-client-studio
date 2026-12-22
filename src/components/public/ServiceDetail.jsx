import { Link } from "@tanstack/react-router";
import { ActionLink } from "./ActionLink";
import { PageIntro } from "./PageIntro";
import { PublicShell } from "./PublicShell";
import { SERVICES } from "./navigation";
import { SERVICE_DETAIL } from "./services-content";

/** Both service detail pages share this layout; only the service and its copy change. */
export function ServiceDetail({ serviceKey }) {
  const service = SERVICES[serviceKey];
  const detail = SERVICE_DETAIL[serviceKey];
  const gutter = "mx-auto w-full max-w-[1320px] px-[clamp(20px,4vw,60px)]";

  return (
    <PublicShell>
      <PageIntro eyebrow="Services" title={service.name} lead={service.sentence}>
        <ActionLink to="/" hash="begin" className="mt-8">
          {service.cta}
        </ActionLink>
      </PageIntro>

      <div className={gutter}>
        <div className="mt-[clamp(40px,6vw,72px)] grid gap-10 border-t border-pub-line pt-10 md:grid-cols-3 md:gap-8">
          {detail.sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-[11px] uppercase tracking-[0.24em] text-pub-muted">{section.title}</h2>
              <p className="mt-4 text-[15.5px] leading-[1.65]">{section.body}</p>
            </section>
          ))}
        </div>
      </div>

      <div className={gutter}>
        <div className="mt-[clamp(40px,6vw,88px)] border-t border-pub-line pt-8">
          <ActionLink to="/" hash="begin">
            {service.cta}
          </ActionLink>
          <p className="mt-6 text-[14px] leading-[1.6] text-pub-muted">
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
    </PublicShell>
  );
}