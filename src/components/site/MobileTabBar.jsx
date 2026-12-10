import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, FolderOpen, House, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { to: "/", label: "Studio", Icon: House },
  { to: "/", hash: "begin", label: "Begin", Icon: ArrowUpRight },
  { to: "/projects", label: "Projects", Icon: FolderOpen },
  { to: "/", hash: "studio", label: "Contact", Icon: MessageCircle },
];

export function MobileTabBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav
      aria-label="Mobile"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-4">
        {tabs.map(({ to, hash, label, Icon }) => {
          const active = to === "/" ? pathname === "/" && !hash : pathname.startsWith(to);
          return (
            <li key={label}>
              <Link
                to={to}
                hash={hash}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 text-[10px] uppercase tracking-[0.14em] transition-colors",
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" strokeWidth={1.6} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}