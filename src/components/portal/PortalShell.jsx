import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { Wordmark } from "@/components/site/Wordmark";
import { SERVICE_LIST } from "@/components/public/navigation";

const navLink =
  "inline-flex min-h-[40px] items-center border border-pub-line px-3 text-[12px] text-pub-muted transition-colors hover:border-pub-ink hover:text-pub-ink data-[status=active]:border-pub-ink data-[status=active]:text-pub-ink";

/**
 * The client portal frame, on the same ivory paper as the public site: the ink wordmark, the
 * client's own projects, the way back into the studio, and the two service doors in the footer.
 */
export function PortalShell({ children, email }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const signedInEmail = email || user?.email;

  return (
    <div className="portal-shell pub-tex pub-tex-paper flex min-h-screen flex-col bg-pub-canvas font-ora-text text-pub-ink">
      <header className="relative">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between gap-4 px-5 lg:px-8">
          <div className="flex items-center gap-4">
            <Link to="/" aria-label="ORA Collective Studios — home">
              <Wordmark />
            </Link>
            <span className="hidden border-l border-pub-line pl-4 text-[11px] uppercase tracking-[0.2em] text-pub-muted sm:block">
              Client portal
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/projects" activeOptions={{ exact: true }} className={`hidden sm:inline-flex ${navLink}`}>
              My Projects
            </Link>
            <Link to="/" hash="begin" className={`hidden sm:inline-flex ${navLink}`}>
              New project
            </Link>
            {signedInEmail ? (
              <span className="hidden max-w-[180px] truncate text-[11.5px] text-pub-muted md:block">{signedInEmail}</span>
            ) : null}
            <button
              type="button"
              onClick={() => {
                logout();
                navigate({ to: "/" });
              }}
              className="flex min-h-[40px] items-center gap-1.5 text-[12px] text-pub-muted transition-colors hover:text-pub-ink"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
        {/* Phones: the same three destinations, in a row of their own. */}
        <nav aria-label="Portal" className="flex border-t border-pub-line sm:hidden">
          {[
            { to: "/projects", label: "My Projects" },
            { to: "/", hash: "begin", label: "New project" },
          ].map((item) => (
            <Link
              key={item.label}
              to={item.to}
              hash={item.hash}
              activeOptions={{ exact: true, includeHash: false }}
              className="flex min-h-[44px] flex-1 items-center justify-center border-r border-pub-line text-[12px] text-pub-muted last:border-r-0 data-[status=active]:font-medium data-[status=active]:text-pub-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <span className="pub-steel-rule absolute inset-x-0 bottom-0" aria-hidden="true" />
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-pub-line">
        <div className="mx-auto flex max-w-[1100px] flex-col gap-4 px-5 py-6 text-[11px] uppercase tracking-[0.16em] text-pub-muted sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <span>ORA Collective Studios, LLC</span>
            {SERVICE_LIST.map((service) => (
              <Link
                key={service.key}
                to={service.to}
                className="transition-colors hover:text-pub-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus"
              >
                {service.name}
              </Link>
            ))}
          </div>
          <span>Ideation to Creation.</span>
        </div>
      </footer>
    </div>
  );
}