import { BuyerQuestions } from "@/components/public/BuyerQuestions";
import { Link } from "@tanstack/react-router";
import { PublicShell } from "./PublicShell";
import { StartBand } from "./StartBand";
import { SERVICES } from "./navigation";
import { SERVICE_DETAIL } from "./services-content";
import { SERVICE_IMAGERY } from "./service-imagery";
import { DiagArrow } from "./Arrow";

export function ServiceDetail({ serviceKey }) {
  const custom = serviceKey === "custom";
  const service = SERVICES[serviceKey];
  const detail = SERVICE_DETAIL[serviceKey];
  const photo = SERVICE_IMAGERY[serviceKey].detail;
  const [firstWord, ...rest] = service.name.split(" ");

  return (
    <PublicShell>
      <section className={custom ? "atelier-feature atelier-reverse" : "atelier-feature"}>
        <div className="atelier-story">
          <Link to="/services" className="pub-eyebrow hover:underline">← &nbsp; Compare services</Link>
          <h1 className="pub-title">{firstWord} <em className="block">{rest.join(" ")}</em></h1>
          <p className="pub-lead">{detail.promise}</p>
          <Link to="/" hash="begin" search={{ service: serviceKey }}
            className="inline-flex min-h-[50px] items-center justify-between gap-5 bg-pub-ink px-5 py-3 text-[11px] font-medium uppercase tracking-[0.09em] text-pub-canvas hover:bg-[#434a39] focus-visible:outline-offset-4">
            {service.cta}<DiagArrow className="h-3.5 w-3.5 shrink-0" />
          </Link>
        </div>
        <figure><img src={photo.src} alt={photo.alt} width="768" height="512" fetchPriority="high" /></figure>
      </section>
      <div className="pub-tex pub-tex-concrete border-y border-pub-line bg-pub-plane">
        <dl className="pub-frame grid divide-y divide-pub-line py-3 md:grid-cols-3 md:divide-x md:divide-y-0 md:py-9">
          {detail.facts.map((fact) => (
            <div key={fact.label} className="grid grid-cols-[1fr_1.3fr] items-center gap-2 py-4 md:block md:px-6 md:py-0 md:first:pl-0">
              <dt className="pub-eyebrow">{fact.label}</dt>
              <dd className="font-ora-display text-[clamp(1.45rem,2.3vw,2.3rem)] leading-[1.1] tracking-[-0.03em] md:mt-2">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="pub-frame grid gap-10 py-[clamp(42px,5vw,90px)] lg:grid-cols-2 lg:gap-[7vw]">
        <div>
          <h2 className="max-w-[15ch] font-ora-display text-[clamp(2.6rem,4.3vw,4.8rem)] leading-none tracking-[-0.04em]">
            {custom ? <>The details define <em>the fit.</em></> : <>A familiar piece, <em>made yours.</em></>}
          </h2>
          <div className="mt-7 max-w-md border-l border-pub-line pl-5">
            <p className="pub-eyebrow">Sample brief</p>
            <h3 className="mt-3 font-ora-display text-[1.65rem] leading-tight">
              {custom ? "A matching set with a specific fit" : "Embroidered polos for a team"}
            </h3>
            <p className="mt-3 text-[15px] leading-relaxed text-pub-muted">
              {custom
                ? "A waist-length zip hoodie with raw shoulder seams and full-length, wide-leg pants. We’d check the hoodie length and leg opening on a sample, then review the wash and embroidery together."
                : "A team needs 24 polos in two fits. We’d compare stock and fabric, size the left-chest logo for both fits, then send a placement proof before stitching."}
            </p>
          </div>
          <Link to={detail.crossover.to} className="mt-7 inline-flex min-h-11 items-center gap-5 border-b border-current text-[11px] uppercase tracking-[0.12em]">
            {detail.crossover.label}<DiagArrow className="h-3 w-3" />
          </Link>
        </div>
        <div className="space-y-7">
          {detail.sections.map((section) => (
            <section key={section.title} className="border-t border-pub-line pt-4">
              <h3 className="font-ora-display text-[clamp(1.8rem,2.5vw,2.8rem)] leading-tight tracking-[-0.03em]">{section.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-pub-muted">{section.body}</p>
            </section>
          ))}
          <details className="border-t border-pub-line pt-4">
            <summary className="cursor-pointer py-2 text-[13px] uppercase tracking-[0.12em]">{custom ? "Development capabilities" : "Decoration options"}</summary>
            <dl className="mt-3 space-y-4">
              {(custom ? [
                ["Design and specifications", "Bring a sketch or reference. We define measurements, construction and finishes."],
                ["Fabric sourcing", "Compare materials by weight, feel and how they hold their shape."],
                ["Sampling and fit", "Review a sample and refine the fit before approving production."],
                ["Production coordination", "We follow the approved specifications through manufacturing and inspection."],
              ] : [
                ["Embroidery", "Stitched logos and lettering for pieces such as staff polos and caps."],
                ["Screen printing", "A good fit for repeated artwork across larger runs."],
                ["Direct-to-film printing", "A full-color transfer for detailed artwork and smaller runs."],
              ]).map(([term, description]) => <div key={term}><dt className="font-medium">{term}</dt><dd className="mt-1 text-[15px] text-pub-muted">{description}</dd></div>)}
            </dl>
          </details>
          <details className="border-t border-pub-line pt-4">
            <summary className="cursor-pointer py-2 text-[13px] uppercase tracking-[0.12em]">What happens next</summary>
            <ol className="list-decimal space-y-4 pl-5 pt-4">
              {detail.next.map((step) => <li key={step.title}><h3>{step.title}</h3><p className="mt-1 text-[14px] text-pub-muted">{step.body}</p></li>)}
            </ol>
          </details>
        </div>
      </div>
      <BuyerQuestions service={serviceKey} />
      <StartBand title={custom ? "Bring us your concept." : "Let’s find the right piece."} service={serviceKey} />
    </PublicShell>
  );
}
