import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { Wordmark } from "@/components/site/Wordmark";

export function PortalShell({ children, email }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const signedInEmail = email || user?.email;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between gap-4 px-5 lg:px-8">
          <div className="flex items-center gap-4">
            <Link to="/" aria-label="ORA Collective Studios — home">
              <Wordmark />
            </Link>
            <span className="hidden border-l border-border pl-4 text-[11px] uppercase tracking-[0.2em] text-muted-foreground sm:block">
              Client portal
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/projects"
              activeOptions={{ exact: true }}
              className="hidden min-h-[40px] items-center border border-border px-3 text-[12px] transition-colors hover:border-foreground data-[status=active]:border-foreground sm:inline-flex"
            >
              My projects
            </Link>
            <Link
              to="/whiteboard"
              className="hidden min-h-[40px] items-center border border-border px-3 text-[12px] transition-colors hover:border-foreground sm:inline-flex"
            >
              Studio live
            </Link>
            <Link
              to="/" hash="begin"
              className="hidden min-h-[40px] items-center border border-border px-3 text-[12px] transition-colors hover:border-foreground sm:inline-flex"
            >
              New project
            </Link>
            {signedInEmail ? (
              <span className="hidden max-w-[180px] truncate text-[11.5px] text-muted-foreground md:block">
                {signedInEmail}
              </span>
            ) : null}
            <button
              type="button"
              onClick={() => {
                logout();
                navigate({ to: "/" });
              }}
              className="flex min-h-[40px] items-center gap-1.5 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
        {/* Phones: the same three destinations, in a row of their own. */}
        <nav aria-label="Portal" className="flex border-t border-border sm:hidden">
          {[
            { to: "/projects", label: "My projects" },
            { to: "/whiteboard", label: "Studio live" },
            { to: "/", hash: "begin", label: "New project" },
          ].map((item) => (
            <Link
              key={item.label}
              to={item.to}
              hash={item.hash}
              activeOptions={{ exact: true, includeHash: false }}
              className="flex min-h-[44px] flex-1 items-center justify-center border-r border-border text-[12px] last:border-r-0 data-[status=active]:font-medium data-[status=active]:text-foreground text-muted-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-[1100px] flex-col gap-1 px-5 py-6 text-[11px] uppercase tracking-[0.16em] text-muted-foreground sm:flex-row sm:justify-between lg:px-8">
          <span>ORA Collective Studios, LLC</span>
          <span>Ideation to Creation.</span>
        </div>
      </footer>
    </div>
  );
}