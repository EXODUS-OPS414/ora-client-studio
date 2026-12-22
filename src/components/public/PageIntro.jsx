import { cn } from "@/lib/utils";

/**
 * The opening block of an inner public page: the eyebrow and chapter numeral on one hairline,
 * then one very large display line with the lead set beside it. Every inner page opens this
 * way, so the whole site reads as one publication rather than a set of separate pages.
 */
export function PageIntro({ eyebrow, index, title, lead, children, className }) {
  return (
    <header className={cn("pub-frame pub-masthead", className)}>
      <div className="flex items-baseline justify-between gap-6 border-b border-pub-line pb-4">
        {eyebrow ? <p className="pub-eyebrow">{eyebrow}</p> : <span />}
        {index ? <span className="pub-numeral">{index}</span> : null}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
        <h1 className="pub-title">{title}</h1>
        {lead ? <p className="pub-lead lg:pb-3">{lead}</p> : null}
      </div>

      {children}
    </header>
  );
}