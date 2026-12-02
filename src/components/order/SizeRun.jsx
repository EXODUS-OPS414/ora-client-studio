import { cn } from "@/lib/utils";

export const SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL"];

export function SizeRun({ value, onChange }) {
  const total = SIZES.reduce((sum, size) => sum + (Number(value[size]) || 0), 0);

  const setSize = (size, raw) => {
    const digits = raw.replace(/[^\d]/g, "").slice(0, 4);
    onChange({ ...value, [size]: digits });
  };

  return (
    <div>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {SIZES.map((size) => (
          <label key={size} className="block">
            <span className="block text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{size}</span>
            <input
              type="text"
              inputMode="numeric"
              value={value[size] ?? ""}
              onChange={(event) => setSize(size, event.target.value)}
              placeholder="0"
              aria-label={`Quantity in size ${size}`}
              className="mt-1 min-h-[44px] w-full border border-border bg-card px-2 text-center text-[15px] tabular-nums text-foreground placeholder:text-muted-foreground/50 focus:border-foreground focus:outline-none"
            />
          </label>
        ))}
      </div>
      <p className={cn("mt-2 text-[11.5px]", total ? "text-foreground" : "text-muted-foreground")}>
        {total ? `${total} pieces sized` : "Optional — leave blank if you would rather confirm sizes later."}
      </p>
    </div>
  );
}