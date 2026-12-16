/** A read-back of every answer, grouped by chapter, each with an edit link. */
export function ReviewPanel({ groups, onEdit }) {
  return (
    <section aria-labelledby="review-heading" className="rounded-ora-field border border-ora-line bg-ora-panel">
      <h3
        id="review-heading"
        className="border-b border-ora-line px-5 py-4 text-[12px] font-normal uppercase tracking-ora-wide text-ora-champagne"
      >
        Review your project
      </h3>
      <div className="divide-y divide-ora-line">
        {groups.map((group, index) => (
          <div key={group.title} className="grid gap-3 px-5 py-4 sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:gap-6">
            <p className="font-ora-display text-[22px] italic leading-tight text-ora-text">{group.title}</p>
            <dl className="grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2">
              {group.rows.map((row) => (
                <div key={row.label} className="min-w-0">
                  <dt className="text-[11px] uppercase tracking-ora-label text-ora-muted">{row.label}</dt>
                  <dd className="mt-1 break-words text-[14px] font-light text-ora-text">{row.value}</dd>
                </div>
              ))}
            </dl>
            {group.index === undefined ? null : (
              <button
                type="button"
                onClick={() => onEdit(group.index)}
                aria-label={`Edit ${group.title}`}
                className="inline-flex min-h-[44px] items-start self-start text-[12px] font-medium uppercase tracking-ora-label text-ora-text underline decoration-ora-champagne decoration-2 underline-offset-[6px] hover:text-ora-champagne focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus sm:min-h-0"
              >
                Edit
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}