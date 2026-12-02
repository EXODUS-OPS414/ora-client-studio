export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-1 px-[clamp(18px,4.2vw,68px)] py-6 text-[10px] uppercase tracking-[0.2em] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} ORA Collective Studios</p>
        <p>Every order is read by a person · Reply within one business day</p>
      </div>
    </footer>
  );
}