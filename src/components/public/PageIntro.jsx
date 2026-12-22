import { cn } from "@/lib/utils";

export function PageIntro({ eyebrow, title, lead, children, className }) {
  return (
    <header className={cn("pub-frame py-[clamp(32px,3.5vw,64px)]", className)}>
      <div className="pub-asym">
        <div>
          {eyebrow && <p className="pub-eyebrow mb-4">{eyebrow}</p>}
          <h1 className="pub-title">{title}</h1>
        </div>
        {lead && <p className="pub-lead lg:pb-1">{lead}</p>}
      </div>
      {children}
    </header>
  );
}
