import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { DiagArrow } from "./Arrow";

/** A text link with the homepage arrow: the shared forward action across public pages. */
export function ActionLink({ to, hash, href, children, className, quiet = false }) {
  const classes = cn(
    "group inline-flex min-h-[44px] items-center gap-3 text-[15px] leading-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus",
    quiet ? "text-pub-muted hover:text-pub-ink" : "text-pub-ink hover:text-pub-focus",
    className,
  );
  const body = (
    <>
      {children}
      <DiagArrow className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
    </>
  );

  if (to) {
    return (
      <Link to={to} hash={hash} className={classes}>
        {body}
      </Link>
    );
  }
  return (
    <a href={href} className={classes}>
      {body}
    </a>
  );
}