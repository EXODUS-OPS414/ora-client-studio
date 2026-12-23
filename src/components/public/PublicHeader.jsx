import { Link } from "@tanstack/react-router";
import { Wordmark } from "@/components/site/Wordmark";
import { Burger, DiagArrow } from "./Arrow";
import { MenuButton } from "./MenuButton";
import { NAV } from "./navigation";

/** The shared public header: the ORA lockup, one forward action and the editorial menu. */
export function PublicHeader() {
  return (
    <header className="relative">
      {/* One frame for every public page: the same measure the page body is set to. */}
      <div className="pub-frame flex h-[72px] items-center justify-between gap-2 sm:gap-5">
        <Link to="/" aria-label="ORA Collective Studios — home" className="shrink-0">
          <Wordmark />
        </Link>

        <div className="flex items-center gap-2 sm:gap-7">
          {/* Never hidden at 320px: the label shortens, the action stays. */}
          <Link
            to={NAV.start.to}
            hash={NAV.start.hash}
            className="group inline-flex min-h-[44px] items-center gap-2 text-[11px] uppercase tracking-[0.1em] sm:text-[12.5px] sm:tracking-[0.16em] text-pub-ink transition-colors hover:text-pub-focus focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus"
          >
            <span className="hidden min-[380px]:inline">{NAV.start.label}</span>
            <span className="min-[380px]:hidden">Start</span>
            <DiagArrow className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>

          <MenuButton className="inline-flex min-h-[44px] items-center gap-3 text-[11px] uppercase tracking-[0.1em] sm:text-[12.5px] sm:tracking-[0.16em] text-pub-ink transition-colors hover:text-pub-focus focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus">
            Menu
            <Burger />
          </MenuButton>
        </div>
      </div>
      {/* Brushed steel seams the page frame; dividers inside the content stay warm. */}
      <span className="pub-steel-rule absolute inset-x-0 bottom-0" aria-hidden="true" />
    </header>
  );
}