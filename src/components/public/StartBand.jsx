import { Link } from "@tanstack/react-router";
import { DiagArrow } from "./Arrow";

export function StartBand({ title, body, service }) {
  return (
    <section className="pub-tex pub-tex-fabric bg-[#23241f] text-pub-canvas" aria-labelledby="start-band-title">
      <div className="pub-frame flex flex-col items-start justify-between gap-7 py-[clamp(36px,4vw,76px)] md:flex-row md:items-center">
        <div>
          <h2 id="start-band-title" className="font-ora-display text-[clamp(2.4rem,4vw,4.3rem)] italic leading-none tracking-[-0.04em]">{title}</h2>
          {body && <p className="mt-4 max-w-[65ch] text-[15px] leading-relaxed text-[#d3d0c4]">{body}</p>}
        </div>
        <Link to="/" hash="begin" search={service ? { service } : undefined}
          className="inline-flex min-h-[50px] shrink-0 items-center gap-8 bg-pub-canvas px-6 text-[11px] font-medium uppercase tracking-[0.12em] text-pub-ink hover:bg-pub-plane focus-visible:outline-offset-4">
          Start a project <DiagArrow className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}
