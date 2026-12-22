import { Link } from "@tanstack/react-router";
import { Image } from "@/components/ui/image";
import { DiagArrow } from "./Arrow";

/**
 * One of the two service paths in the comparison: its photograph, numeral, title link,
 * description, examples.
 *
 * The photograph is flush with the column and clipped by the page's own hairline, so it reads as
 * part of the grid the text is set on rather than a card floating above it.
 */
export function ServiceColumn({ service, index, image }) {
  return (
    <article className="flex flex-col">
      {image ? (
        <figure className="mb-7">
          <Image
            src={image.src}
            alt={image.alt}
            loading="lazy"
            className="aspect-[4/5] w-full lg:max-h-[600px]"
          />
          <figcaption className="mt-3 flex items-baseline gap-3 text-[11px] uppercase tracking-[0.16em] text-pub-muted">
            <span aria-hidden="true" className="h-px w-6 self-center bg-pub-oak" />
            {image.caption}
          </figcaption>
        </figure>
      ) : null}

      <div className="flex items-baseline justify-between gap-4 border-b border-pub-line pb-3">
        <span className="pub-numeral">{String(index + 1).padStart(2, "0")}</span>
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
        {service.examples.map((example) => (
          <li
            key={example}
            className="border-t border-pub-line py-3 text-[13.5px] leading-[1.5] text-pub-muted"
          >
            {example}
          </li>
        ))}
      </ul>
    </article>
  );
}