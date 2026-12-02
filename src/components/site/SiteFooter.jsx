import { Link } from "@tanstack/react-router";
import { Wordmark } from "@/components/site/Wordmark";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto max-w-[1240px] px-5 py-12 lg:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Wordmark />
            <p className="mt-5 max-w-xs font-display text-[22px] leading-snug text-foreground">
              Ideation to Creation.
            </p>
          </div>

          <div>
            <p className="label-eyebrow">Studio</p>
            <ul className="mt-4 space-y-2.5 text-[13px] text-muted-foreground">
              <li>
                <Link to="/begin" className="transition-colors hover:text-foreground">
                  Begin a project
                </Link>
              </li>
              <li>
                <Link to="/projects" className="transition-colors hover:text-foreground">
                  Access my projects
                </Link>
              </li>
              <li>
                <Link to="/begin" search={{ purpose: "reorder" }} className="transition-colors hover:text-foreground">
                  Reorder a previous project
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="label-eyebrow">Response</p>
            <p className="mt-4 text-[13px] leading-relaxed text-muted-foreground">
              Every request is read by a person at the studio. We reply to new inquiries within one business day,
              Monday through Friday.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-border pt-6 text-[11px] uppercase tracking-[0.18em] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} ORA Collective Studios, LLC</p>
          <p>Custom apparel · Apparel development</p>
        </div>
      </div>
    </footer>
  );
}