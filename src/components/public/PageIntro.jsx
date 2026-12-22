/** The opening block of an inner public page: eyebrow, display heading and one lead paragraph. */
export function PageIntro({ eyebrow, title, lead, children }) {
  return (
    <header className="mx-auto w-full max-w-[1320px] px-[clamp(20px,4vw,60px)] pt-[clamp(44px,6vw,88px)]">
      {eyebrow ? <p className="text-[11px] uppercase tracking-[0.24em] text-pub-muted">{eyebrow}</p> : null}
      <h1 className="mt-4 max-w-[18ch] font-ora-display text-[clamp(44px,6vw,88px)] font-normal leading-[1.02]">{title}</h1>
      {lead ? (
        <p className="mt-6 max-w-[58ch] text-[16px] leading-[1.6] text-pub-muted sm:text-[17px]">{lead}</p>
      ) : null}
      {children}
    </header>
  );
}