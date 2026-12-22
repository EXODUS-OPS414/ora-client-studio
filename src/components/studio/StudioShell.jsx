import { Link, useRouterState } from "@tanstack/react-router";
import { Activity, ArrowLeft, CircleDollarSign, Factory, FolderOpen, LayoutDashboard, LogOut, PenLine, Settings, Shirt } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { Wordmark } from "@/components/site/Wordmark";
import { cn } from "@/lib/utils";

// The Command Centre is the studio's home; everything else is reached from it or from here.
// Production staff (non-admins) see only their production board.
const nav = [
  { to: "/studio", label: "Command centre", Icon: LayoutDashboard, exact: true },
  { to: "/studio/inquiries", label: "Projects", Icon: FolderOpen },
  { to: "/studio/catalog", label: "Garments", Icon: Shirt },
  { to: "/studio/finance", label: "Finance", Icon: CircleDollarSign },
  { to: "/studio/dashboard", label: "Production board", Icon: Factory, staff: true },
  { to: "/studio/whiteboard", label: "Whiteboard", Icon: PenLine },
  { to: "/studio/automations", label: "Automations", Icon: Activity },
  { to: "/studio/settings", label: "Settings", Icon: Settings },
];

export function StudioShell({ children, user, allowStaff = false }) {
  const { logout } = useAuth();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isAdmin = user?.role === "admin";
  const links = nav.filter((item) => isAdmin || item.staff);

  if (!user || (!isAdmin && !allowStaff)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-5">
        <div className="max-w-md border border-border bg-card p-8 text-center">
          <h1 className="font-display text-[26px]">Studio access required.</h1>
          <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
            This area is limited to ORA Collective Studios administrators. If you believe you should have access, ask
            the studio owner to update your role.
          </p>
          <Link
            to="/projects"
            className="mt-6 inline-flex min-h-[44px] items-center bg-foreground px-5 text-[12.5px] text-primary-foreground"
          >
            Go to my projects
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="atelier-workspace min-h-screen bg-background lg:flex">
      <aside className="atelier-sidebar border-b border-border bg-card lg:min-h-screen lg:w-[236px] lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-4 px-5 py-4 lg:block lg:py-6">
          <Link to="/studio" aria-label="ORA command centre">
            <Wordmark tone="light" />
          </Link>
          <p className="mt-2 hidden text-[10px] uppercase tracking-[0.22em] text-muted-foreground lg:block">
            Command centre
          </p>
        </div>
        <nav aria-label="Studio" className="flex flex-wrap gap-1 px-3 pb-3 lg:block lg:space-y-1 lg:px-3 lg:pb-6">
          {links.map(({ to, label, Icon, exact }) => {
            const active = exact ? pathname === to : pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                className={cn(
                  "flex min-h-[42px] shrink-0 items-center gap-2.5 px-3 text-[12.5px] transition-colors",
                  active
                    ? "bg-background text-foreground"
                    : "text-muted-foreground hover:bg-background/70 hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.6} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="flex flex-wrap border-t border-border px-3 py-2 lg:block lg:py-4">
          <Link
            to="/"
            className="flex min-h-[38px] items-center gap-2 px-3 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            View the studio site
          </Link>
          <button
            type="button"
            onClick={() => logout()}
            className="flex min-h-[38px] lg:w-full items-center gap-2 px-3 text-left text-[12px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 pb-16">{children}</main>
    </div>
  );
}
