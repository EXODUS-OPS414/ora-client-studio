import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { DiagArrow } from "./Arrow";

/**
 * The homepage's forward action: tracked caps over a fine champagne rule, with the diagonal
 * arrow. `quiet` keeps an inline sentence link for use inside a paragraph.
 */
export function ActionLink({ to, hash, href, children, className, quiet = false }) {
  const classes = cn(
    "group inline-flex min-h-[44px] items-center gap-3 leading-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus",
    quiet ? "text-[15px] text-pub-muted hover:text-pub-ink" : "text-[13px] uppercase tracking-[0.14em] text-pub-ink hover:text-pub-oak",
    className,
  );

  const body = (
    <>
      {quiet ? (
        children
      ) : (
        <span className="relative pb-2">
          {children}
          <span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-pub-accent transition-transform duration-200 group-hover:scale-x-105"
          />
        </span>
      )}
      <DiagArrow
        className={cn(
          "h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5",
          !quiet && "-mt-2",
        )}
      />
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