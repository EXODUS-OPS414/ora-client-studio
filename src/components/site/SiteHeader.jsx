import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import { Wordmark } from "@/components/site/Wordmark";

const link = "text-[10px] uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:text-foreground";

export function SiteHeader() {
  const { isAuthenticated, isLoadingAuth, user } = useAuth();

  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex h-[64px] max-w-[1180px] items-center justify-between gap-6 px-[clamp(18px,4.2vw,68px)]">
        <Link to="/" aria-label="ORA Collective Studios — start an order">
          <Wordmark />
        </Link>

        <nav aria-label="Account" className="flex items-center gap-5">
          {!isLoadingAuth && isAuthenticated && user?.role === "admin" ? (
            <Link to="/studio" className={link}>
              Studio
            </Link>
          ) : null}
          <Link to="/begin" className={link}>
            Begin
          </Link>
          {isLoadingAuth ? null : isAuthenticated ? (
            <Link to="/whiteboard" className={link}>
              Studio live
            </Link>
          ) : null}
          {isLoadingAuth ? null : isAuthenticated ? (
            <Link to="/projects" className={link}>
              My orders
            </Link>
          ) : (
            <Link to="/login" className={link}>
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}