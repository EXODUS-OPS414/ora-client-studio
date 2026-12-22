import { cn } from "@/lib/utils";

/**
 * A full-width band of an inner page. On the ivory canvas it is a rule and generous air; with
 * `tone="ink"` it becomes the limestone plane, a slightly deeper warm surface that gives a long
 * page its rhythm without turning it dark.
 */
export function Section({ id, index, title, intro, children, className, tone = "canvas" }) {
  const contrast = tone === "ink";
  return (
    <section
      id={id}
      className={cn(contrast ? "border-y border-pub-line bg-pub-plane" : "bg-pub-canvas", className)}
    >
      <div className="pub-frame py-[clamp(40px,6vw,88px)]">
        {title ? (
          <header className="flex flex-wrap items-baseline justify-between gap-4 border-b border-pub-line pb-5">
            <h2 className="max-w-[24ch] font-ora-display text-[clamp(1.9rem,3.4vw,3.1rem)] font-normal leading-[1.02] tracking-[-0.02em]">
              {title}
            </h2>
            {index ? <span className="pub-numeral">{index}</span> : null}
          </header>
        ) : null}

        {intro ? (
          <p className="mt-5 max-w-[56ch] text-[15.5px] leading-[1.62] text-pub-muted">{intro}</p>
        ) : null}

        <div className={title || intro ? "mt-10" : undefined}>{children}</div>
      </div>
    </section>
  );
}