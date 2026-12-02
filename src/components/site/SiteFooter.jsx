import { Link } from "@tanstack/react-router";
import { Wordmark } from "@/components/site/Wordmark";

export function SiteFooter() {
  return (
    <footer className="bg-foreground text-[#F2EBDD]">
      <div className="mx-auto max-w-[1480px] px-[clamp(18px,4.2vw,68px)] py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Wordmark tone="light" />
            <p className="mt-6 max-w-xs font-display text-[24px] leading-snug text-[#F2EBDD]">
              Ideation to Creation.
            </p>
          </div>

          <div>
            <p className="text-[9.5px] uppercase tracking-[0.24em] text-[#F2EBDD]/55">Studio</p>
            <ul className="mt-4 space-y-3 text-[12px] uppercase tracking-[0.14em] text-[#F2EBDD]/80">
              <li>
                <Link to="/begin" className="transition-colors hover:text-[#F2EBDD]">
                  Begin a project
                </Link>
              </li>
              <li>
                <Link to="/projects" className="transition-colors hover:text-[#F2EBDD]">
                  My projects
                </Link>
              </li>
              <li>
                <Link
                  to="/begin"
                  search={{ purpose: "reorder" }}
                  className="transition-colors hover:text-[#F2EBDD]"
                >
                  Reorder a previous project
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-[9.5px] uppercase tracking-[0.24em] text-[#F2EBDD]/55">Response</p>
            <p className="mt-4 text-[12.5px] leading-relaxed text-[#F2EBDD]/75">
              Every request is read by a person at the studio. We reply to new inquiries within one business day,
              Monday through Friday.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-[#F2EBDD]/20 pt-6 text-[9.5px] uppercase tracking-[0.22em] text-[#F2EBDD]/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} ORA Collective Studios, LLC</p>
          <p>Custom apparel · Apparel development</p>
        </div>
      </div>
    </footer>
  );
}