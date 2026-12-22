import { useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { GARMENT_MORE, GARMENT_PRIMARY, garmentLabel } from "@/features/intake/content";

const NOT_SURE = "Not sure yet";

const tile = cn(
  "flex min-h-[52px] items-center justify-center gap-2 rounded-ora-field border px-3 py-3 text-center text-[14px] leading-snug",
  "border-ora-line-strong/70 bg-ora-field text-ora-text transition-[border-color,background-color,color] duration-ora-fast ease-ora",
  "group-hover:border-ora-champagne/70 group-hover:bg-ora-raised/40",
  "peer-checked:border-ora-champagne peer-checked:bg-ora-raised",
  "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ora-focus",
);

function GarmentTile({ value, checked, onChange }) {
  return (
    <label className="group relative block cursor-pointer">
      <input type="checkbox" value={value} checked={checked} onChange={onChange} className="peer sr-only" />
      <span className={tile}>
        {/* The check keeps its box when unchecked, so the label never shifts as tiles are picked. */}
        <span
          aria-hidden="true"
          className={cn(
            "flex h-3.5 w-3.5 shrink-0 items-center justify-center transition-opacity duration-ora-fast",
            checked ? "opacity-100" : "opacity-0",
          )}
        >
          <Check className="h-3.5 w-3.5 text-ora-champagne" strokeWidth={2.25} />
        </span>
        {garmentLabel(value)}
      </span>
    </label>
  );
}

/**
 * The garment question: six categories in a steady grid, the rest one quiet control away. A garment
 * chosen from the revealed group keeps its tile after collapsing, so a saved or resumed answer is
 * never hidden from the visitor.
 */
export function GarmentPicker({ garments, onToggle, note }) {
  const [open, setOpen] = useState(false);
  const selected = (value) => garments.includes(value);
  const notSure = selected(NOT_SURE);

  // Open, the panel below holds the rest; collapsed, only a chosen one stays on the grid.
  const revealed = open ? [] : GARMENT_MORE.filter(selected);

  return (
    <div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {GARMENT_PRIMARY.map((value) => (
          <GarmentTile key={value} value={value} checked={selected(value)} onChange={() => onToggle(value)} />
        ))}
        {revealed.map((value) => (
          <GarmentTile key={value} value={value} checked={selected(value)} onChange={() => onToggle(value)} />
        ))}
      </div>

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="q-garments-more"
        className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-[12.5px] uppercase tracking-ora-label text-ora-champagne transition-colors hover:text-ora-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus"
      >
        {open ? (
          <Minus aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
        ) : (
          <Plus aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
        )}
        {open ? "Show fewer garments" : "View more garments"}
      </button>

      {/* Height animates on the grid row, so revealing the rest never jumps the page. */}
      <div
        id="q-garments-more"
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-ora",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <div className="grid grid-cols-2 gap-2.5 pt-2.5 sm:grid-cols-3">
            {GARMENT_MORE.map((value) => (
              <GarmentTile key={value} value={value} checked={selected(value)} onChange={() => onToggle(value)} />
            ))}
          </div>
        </div>
      </div>

      {note ? <div className="mt-3">{note}</div> : null}

      <label className="group mt-2 flex min-h-[44px] w-fit cursor-pointer items-center gap-2.5">
        <input
          type="checkbox"
          value={NOT_SURE}
          checked={notSure}
          onChange={() => onToggle(NOT_SURE)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="flex h-[18px] w-[18px] shrink-0 items-center justify-center border border-ora-line-strong text-ora-on-champagne transition-colors peer-checked:border-ora-champagne peer-checked:bg-ora-champagne peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ora-focus"
        >
          {notSure ? <Check className="h-3 w-3" strokeWidth={2.5} /> : null}
        </span>
        <span className="text-[13.5px] text-ora-muted transition-colors peer-checked:text-ora-text">Not sure yet</span>
      </label>
    </div>
  );
}