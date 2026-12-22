/**
 * A read-back of every answer the visitor actually gave, in three groups, each with its own Edit.
 * Rules and labels only: no cards inside cards, and every value wraps rather than overflowing.
 */
export function ReviewPanel({ groups, onEdit }) {
  return (
    <section aria-labelledby="review-heading" className="border-t border-ora-line pt-5">
      <h3 id="review-heading" className="text-[11px] uppercase tracking-ora-wide text-ora-champagne">
        Review your project
      </h3>

      <div className="mt-5">
        {groups.map((group) => (
          <div key={group.title} className="border-t border-ora-line py-4 first:border-t-0 first:pt-0">
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-[11px] uppercase tracking-ora-label text-ora-muted">{group.title}</p>
              {group.index === undefined ? null : (
                <button
                  type="button"
                  onClick={() => onEdit(group.index)}
                  aria-label={`Edit ${group.title}`}
                  className="inline-flex min-h-[44px] items-center text-[12px] font-medium uppercase tracking-ora-label text-ora-text underline decoration-ora-champagne decoration-2 underline-offset-[6px] transition-colors hover:text-ora-champagne focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus"
                >
                  Edit
                </button>
              )}
            </div>

            <dl className="mt-3 grid gap-y-2.5">
              {group.rows.map((row) => (
                <div key={row.label} className="grid gap-0.5 sm:grid-cols-[150px_minmax(0,1fr)] sm:items-baseline sm:gap-4">
                  <dt className="text-[11px] uppercase tracking-[0.16em] text-ora-muted">{row.label}</dt>
                  <dd className="min-w-0 break-words text-[14px] font-light leading-relaxed text-ora-text">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}