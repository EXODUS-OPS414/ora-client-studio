import { Link } from "@tanstack/react-router";
import { Wordmark } from "@/components/site/Wordmark";
import { Burger, DiagArrow } from "./Arrow";
import { MenuButton } from "./MenuButton";
import { NAV } from "./navigation";

/** The shared public header: the ORA lockup, one forward action and the editorial menu. */
export function PublicHeader() {
  return (
    <header className="border-b border-pub-line">
      <div className="mx-auto flex h-[72px] w-full max-w-[1320px] items-center justify-between gap-5 px-[clamp(20px,4vw,60px)]">
        <Link to="/" aria-label="ORA Collective Studios — home" className="shrink-0">
          <Wordmark />
        </Link>

        <div className="flex items-center gap-4 sm:gap-7">
          {/* Never hidden at 320px: the label shortens, the action stays. */}
          <Link
            to={NAV.start.to}
            hash={NAV.start.hash}
            className="group inline-flex min-h-[44px] items-center gap-2 text-[12.5px] uppercase tracking-[0.16em] text-pub-ink transition-colors hover:text-pub-focus focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus"
          >
            <span className="hidden sm:inline">{NAV.start.label}</span>
            <span className="sm:hidden">Start</span>
            <DiagArrow className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>

          <MenuButton className="inline-flex min-h-[44px] items-center gap-3 text-[12.5px] uppercase tracking-[0.16em] text-pub-ink transition-colors hover:text-pub-focus focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus">
            Menu
            <Burger />
          </MenuButton>
        </div>
      </div>
    </header>
  );
}