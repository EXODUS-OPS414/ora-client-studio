import { cn } from "@/lib/utils";

/** A full-width editorial band: shared edges, one rule, generous vertical rhythm. */
export function Section({ id, title, intro, children, className, tone = "canvas" }) {
  return (
    <section
      id={id}
      className={cn(
        "mx-auto w-full max-w-[1320px] px-[clamp(20px,4vw,60px)] py-[clamp(40px,6vw,88px)]",
        tone === "plane" && "bg-pub-plane",
        className,
      )}
    >
      {title ? (
        <h2 className="max-w-[24ch] font-ora-display text-[clamp(32px,4vw,56px)] font-normal leading-[1.08]">{title}</h2>
      ) : null}
      {intro ? <p className="mt-4 max-w-[58ch] text-[16px] leading-[1.6] text-pub-muted">{intro}</p> : null}
      <div className={title || intro ? "mt-10" : undefined}>{children}</div>
    </section>
  );
}