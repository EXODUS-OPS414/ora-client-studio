import { Link } from "@tanstack/react-router";
import { DiagArrow } from "./Arrow";

/** One of the two service paths in the comparison: title link, description and examples. */
export function ServiceColumn({ service, index }) {
  return (
    <article className="flex flex-col">
      <p className="text-[11px] tabular-nums uppercase tracking-[0.24em] text-pub-muted">
        {String(index + 1).padStart(2, "0")}
      </p>
      <h2 className="mt-5 font-ora-display text-[clamp(30px,3.4vw,44px)] font-normal leading-[1.05]">
        <Link
          to={service.to}
          className="group inline-flex items-baseline gap-3 transition-colors hover:text-pub-focus focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus"
        >
          {service.name}
          <DiagArrow className="h-3.5 w-3.5 shrink-0 self-center transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      </h2>
      <p className="mt-4 max-w-[42ch] text-[16px] leading-[1.6] text-pub-muted">{service.lead}</p>
      <ul className="mt-6 space-y-1.5 text-[13.5px] leading-[1.5] text-pub-muted">
        {service.examples.map((example) => (
          <li key={example} className="border-t border-pub-line pt-1.5">
            {example}
          </li>
        ))}
      </ul>
    </article>
  );
}