import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import { Wordmark } from "@/components/site/Wordmark";
import { TopStrip } from "@/components/site/TopStrip";

const navLink = "text-[10px] uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:text-foreground";

export function SiteHeader() {
  const { isAuthenticated, isLoadingAuth, user } = useAuth();

  return (
    <>
      <TopStrip />
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
        <div className="mx-auto flex h-[68px] max-w-[1480px] items-center justify-between gap-6 px-[clamp(18px,4.2vw,68px)]">
          <Link to="/" aria-label="ORA Collective Studios — home" className="shrink-0">
            <Wordmark />
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-9 lg:flex">
            <Link to="/" hash="studio" className={navLink}>
              The studio
            </Link>
            <Link to="/" hash="lanes" className={navLink}>
              What we make
            </Link>
            <Link to="/" hash="process" className={navLink}>
              Services
            </Link>
            {isAuthenticated && user?.role === "admin" ? (
              <Link to="/studio" className={navLink}>
                Command centre
              </Link>
            ) : null}
          </nav>

          <div className="flex items-center gap-5">
            {!isLoadingAuth && !isAuthenticated ? (
              <Link to="/login" className={cnHidden}>
                Sign in
              </Link>
            ) : null}
            {isAuthenticated ? (
              <Link to="/projects" className={cnHidden}>
                My projects
              </Link>
            ) : null}
            <Link
              to="/begin"
              className="group inline-flex min-h-[44px] items-center gap-3 bg-foreground pl-4 pr-2 text-[10px] uppercase tracking-[0.2em] text-primary-foreground transition-opacity hover:opacity-90"
            >
              Start a project
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F2EBDD]/35 text-[13px] leading-none">
                ↗
              </span>
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}

const cnHidden = "hidden text-[10px] uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:text-foreground sm:block";