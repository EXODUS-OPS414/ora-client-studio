import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import { Wordmark } from "@/components/site/Wordmark";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  const { isAuthenticated, isLoadingAuth, user } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-4 px-5 sm:h-[72px] lg:px-8">
        <Link to="/" aria-label="ORA Collective Studios — home" className="shrink-0">
          <Wordmark />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          <Link
            to="/"
            hash="lanes"
            className="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            What we make
          </Link>
          <Link
            to="/"
            hash="process"
            className="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            How it works
          </Link>
          <Link
            to="/"
            hash="studio"
            className="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            The studio
          </Link>
          {isAuthenticated && user?.role === "admin" ? (
            <Link
              to="/studio"
              className="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
            >
              Command centre
            </Link>
          ) : null}
        </nav>

        <div className="flex items-center gap-2 sm:gap-4">
          {!isLoadingAuth && !isAuthenticated ? (
            <Link
              to="/login"
              className="hidden text-[13px] text-muted-foreground transition-colors hover:text-foreground sm:block"
            >
              Sign in
            </Link>
          ) : null}
          {isAuthenticated ? (
            <Link
              to="/projects"
              className="hidden text-[13px] text-muted-foreground transition-colors hover:text-foreground sm:block"
            >
              My projects
            </Link>
          ) : null}
          <Button asChild className="h-10 px-4 text-[13px]">
            <Link to="/begin">Begin a project</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}