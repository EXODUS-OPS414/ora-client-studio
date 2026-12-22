import { cn } from "@/lib/utils";

/**
 * A full-width band of an inner page. On the ivory canvas it is a rule and generous air; with
 * `tone="ink"` it becomes the espresso surface the homepage is built on, so a long page has the
 * same dark/light rhythm as the landing page.
 */
export function Section({ id, index, title, intro, children, className, tone = "canvas" }) {
  const ink = tone === "ink";
  return (
    <section id={id} className={cn(ink ? "pub-band" : "bg-pub-canvas", className)}>
      <div className="pub-frame py-[clamp(40px,6vw,88px)]">
        {title ? (
          <header
            className={cn(
              "flex flex-wrap items-baseline justify-between gap-4 border-b pb-5",
              ink ? "border-ora-cream/15" : "border-pub-line",
            )}
          >
            <h2
              className={cn(
                "max-w-[24ch] font-ora-display text-[clamp(1.9rem,3.4vw,3.1rem)] font-normal leading-[1.02] tracking-[-0.02em]",
                ink && "text-ora-parchment",
              )}
            >
              {title}
            </h2>
            {index ? <span className={cn("pub-numeral", ink && "text-ora-champagne")}>{index}</span> : null}
          </header>
        ) : null}

        {intro ? (
          <p className={cn("mt-5 max-w-[56ch] text-[15.5px] leading-[1.62]", ink ? "text-ora-muted" : "text-pub-muted")}>
            {intro}
          </p>
        ) : null}

        <div className={title || intro ? "mt-10" : undefined}>{children}</div>
      </div>
    </section>
  );
}