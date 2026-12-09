import { useEffect, useRef, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { claimProject } from "@/lib/workflow-fns";
import { useAuth } from "@/lib/AuthContext";
import { PortalShell } from "@/components/portal/PortalShell";

// Opened from a link in a project email. Signing in (or creating an account) with the address the
// email went to proves that address is the client's, and the project joins their portal. Any other
// account is told which address the link was for (masked) and nothing is linked.
const safeNext = (value) => (typeof value === "string" && /^\/projects\/[A-Za-z0-9-]+(\?[A-Za-z0-9=&_%#-]*)?$/.test(value) ? value : "");

export const Route = createFileRoute("/_authed/projects/claim")({
  head: () => ({ meta: [{ title: "Open your project — ORA Collective Studios" }] }),
  validateSearch: (search) => ({
    t: typeof search.t === "string" ? search.t.slice(0, 80) : "",
    next: safeNext(search.next),
  }),
  component: ClaimPage,
});

function ClaimPage() {
  const { t, next } = Route.useSearch();
  const { user } = Route.useRouteContext();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: "working" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!t) {
      setState({ status: "error", code: "invalid", message: "This link is incomplete. Open it again from the email." });
      return;
    }
    claimProject({ data: { token: t } })
      .then((result) => {
        if (!result?.ok) {
          setState({ status: "error", ...result });
          return;
        }
        const target = next && next.startsWith(`/projects/${result.project_code}`) ? next : `/projects/${result.project_code}`;
        // A replace: the token is not left in history or shown again.
        navigate({ href: target, replace: true });
      })
      .catch(() => setState({ status: "error", code: "failed", message: "We couldn't open the project just now. Please try the link again." }));
  }, [t, next, navigate]);

  return (
    <PortalShell email={user?.email}>
      <div className="mx-auto max-w-[560px] px-5 py-16 lg:px-8">
        {state.status === "working" ? (
          <p className="flex items-center gap-2 text-[14px] text-muted-foreground" role="status">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Opening your project…
          </p>
        ) : (
          <div className="border border-border bg-card p-6">
            <p className="label-eyebrow">Project link</p>
            <h1 className="mt-2 font-display text-[1.7rem] leading-tight">
              {state.code === "wrong_account" ? "This link belongs to another email address." : "This link can't be used."}
            </h1>
            <p className="mt-3 text-[13.5px] leading-relaxed text-muted-foreground">{state.message}</p>
            {state.code === "wrong_account" ? (
              <>
                <p className="mt-3 text-[13.5px] leading-relaxed text-muted-foreground">
                  You're signed in as <span className="text-foreground">{user?.email}</span>
                  {state.sent_to ? (
                    <>
                      ; the email was sent to <span className="text-foreground">{state.sent_to}</span>
                    </>
                  ) : null}
                  . Sign out, then open the link again and sign in with that address.
                </p>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="mt-5 inline-flex min-h-[48px] items-center bg-foreground px-5 text-[12px] uppercase tracking-[0.14em] text-primary-foreground"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link to="/projects" className="mt-5 inline-flex min-h-[48px] items-center border border-border px-5 text-[13px] hover:border-foreground">
                Go to my projects
              </Link>
            )}
          </div>
        )}
      </div>
    </PortalShell>
  );
}
