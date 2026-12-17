import { useState } from "react";
import { ContactDialog } from "@/components/site/ContactDialog";

export function SiteFooter() {
  const [contactOpen, setContactOpen] = useState(false);

  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-1 px-[clamp(18px,4.2vw,68px)] py-6 text-[10px] uppercase tracking-[0.2em] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} ORA Collective Studios</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <p>Every order is read by a person · Reply within one business day</p>
          <button
            type="button"
            onClick={() => setContactOpen(true)}
            className="underline decoration-1 underline-offset-4 transition-colors hover:text-foreground"
          >
            Message the studio
          </button>
        </div>
      </div>
      <ContactDialog open={contactOpen} onOpenChange={setContactOpen} />
    </footer>
  );
}