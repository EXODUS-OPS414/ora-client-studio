import { Link } from "@tanstack/react-router";
import { DiagArrow } from "./Arrow";

/** One of the two service paths in the comparison: numeral, title link, description, examples. */
export function ServiceColumn({ service, index }) {
  return (
    <article className="flex flex-col">
      <div className="flex items-baseline justify-between gap-4 border-b border-pub-line pb-3">
        <span className="pub-numeral">{String(index + 1).padStart(2, "0")}</span>
        <span className="pub-eyebrow">A path</span>
      </div>

      <h2 className="mt-6 font-ora-display text-[clamp(1.9rem,3.5vw,3rem)] font-normal leading-[0.98] tracking-[-0.025em]">
        <Link
          to={service.to}
          className="group inline-flex items-baseline gap-3 transition-colors hover:text-pub-oak focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus"
        >
          {service.name}
          <DiagArrow className="h-3.5 w-3.5 shrink-0 self-center transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      </h2>

      <p className="mt-4 max-w-[40ch] text-[16px] leading-[1.6]">{service.lead}</p>

      <ul className="mt-8">
        {service.examples.map((example, i) => (
          <li
            key={example}
            className="flex items-baseline gap-4 border-t border-pub-line py-3 text-[13.5px] leading-[1.5] text-pub-muted"
          >
            <span className="pub-numeral text-[12px]">{String(i + 1).padStart(2, "0")}</span>
            {example}
          </li>
        ))}
      </ul>
    </article>
  );
}