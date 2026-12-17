// Dry-erase writing on the studio board: a bulleted heading, or a few bulleted lines.
export function BoardHeading({ children, count, className }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${className ?? ""}`}>
      <h2 className="font-marker flex items-baseline gap-2 text-[25px] leading-tight text-foreground">
        <span aria-hidden="true" className="text-muted-foreground">
          •
        </span>
        {children}
      </h2>
      {count === undefined || count === null ? null : (
        <span className="font-marker text-[19px] tabular-nums text-muted-foreground">{count}</span>
      )}
    </div>
  );
}

export function BoardBullets({ items, className }) {
  return (
    <ul className={`font-marker space-y-1 text-[19px] leading-[1.3] text-foreground/85 ${className ?? ""}`}>
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span aria-hidden="true" className="text-muted-foreground">
            –
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}