/** Charcoal utility strip above the header — the brand's single deliberate tagline line. */
export function TopStrip() {
  return (
    <div className="bg-foreground text-[#F2EBDD]">
      <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-6 px-[clamp(18px,4.2vw,68px)] py-2">
        <p className="text-[9.5px] uppercase tracking-[0.24em]">ORA / Ideation to Creation</p>
        <p className="hidden text-[9.5px] uppercase tracking-[0.24em] text-[#F2EBDD]/60 md:block">
          Design · Source · Produce · Deliver
        </p>
      </div>
    </div>
  );
}