import { Trash2 } from "lucide-react";
import { PRODUCTION_STAGES } from "@/lib/productionStages";

export function ProductionItemRow({ item, onStageChange, onDelete, busy }) {
  return (
    <li className="border-b border-border px-4 py-3 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[12.5px]">{item.label}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {item.quantity} units
            {item.size ? ` · ${item.size}` : ""}
            {item.notes ? ` · ${item.notes}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <label className="sr-only" htmlFor={`stage-${item.id}`}>
            Stage for {item.label}
          </label>
          <select
            id={`stage-${item.id}`}
            value={item.stage}
            disabled={busy}
            onChange={(event) => onStageChange(item, event.target.value)}
            className="min-h-[34px] border border-border bg-card px-2 text-[11.5px] disabled:opacity-50"
          >
            {PRODUCTION_STAGES.map((stage) => (
              <option key={stage.value} value={stage.value}>
                {stage.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onDelete(item)}
            disabled={busy}
            aria-label={`Remove ${item.label}`}
            className="flex h-[34px] w-[34px] items-center justify-center border border-border text-muted-foreground transition-colors hover:border-destructive hover:text-destructive disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </li>
  );
}